from datetime import datetime

import oracledb

from app.services.audit.pending_issues.pending_issues_data import (
    PendingIssueDataError,
    create_pending_issue,
    delete_pending_issue,
    get_pending_issues,
    set_pending_issue_resolved,
    update_pending_issue,
)


class FakeResultCursor:
    description = [(name.upper(),) for name in (
        "nr_seq_pendencia",
        "nr_seq_analise",
        "nr_seq_conta",
        "nr_seq_conta_proc",
        "nr_seq_conta_mat",
        "nr_seq_proc_partic",
        "ds_titulo",
        "ds_texto",
        "ie_resolvida",
        "ds_usuario_criacao",
        "dt_criacao",
        "ds_usuario_atualizacao",
        "dt_atualizacao",
        "ds_usuario_resolucao",
        "dt_resolucao",
    )]

    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, output=None):
        self.output = output
        self.procedure = None
        self.parameters = None
        self.closed = False

    def var(self, _type):
        self.variable = FakeVariable(self.output)
        return self.variable

    def callproc(self, procedure, parameters):
        self.procedure = procedure
        self.parameters = parameters
        if procedure.endswith("CRIAR"):
            parameters[-1].value = 812

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self._cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def test_get_pending_issues_maps_item_context_and_actor_metadata():
    created_at = datetime(2026, 10, 14, 10, 30)
    result_cursor = FakeResultCursor(
        [
            (
                812,
                9885,
                13470,
                62442,
                None,
                990,
                "Conferir medicamento",
                "Validar a dose prescrita.",
                "N",
                "Daniel Galvan",
                created_at,
                "Maria Silva",
                created_at,
                None,
                None,
            )
        ]
    )
    cursor = FakeCursor(result_cursor)
    connection = FakeConnection(cursor)

    result = get_pending_issues(connection, 9885)

    assert result == [
        {
            "id": "812",
            "auditNumber": 9885,
            "accountNumber": "13470",
            "procedureAccountId": "62442",
            "materialAccountId": "",
            "procedureParticipantId": "990",
            "title": "Conferir medicamento",
            "text": "Validar a dose prescrita.",
            "resolved": False,
            "createdBy": "Daniel Galvan",
            "createdAt": created_at.isoformat(),
            "updatedBy": "Maria Silva",
            "updatedAt": created_at.isoformat(),
            "resolvedBy": "",
            "resolvedAt": None,
        }
    ]
    assert cursor.procedure == "INTERFACE_AUDITORIA_PENDENCIAS_PCK.OBTER"
    assert result_cursor.closed and cursor.closed


def test_create_pending_issue_sends_stable_item_context_and_commits():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    issue_id = create_pending_issue(
        connection,
        9885,
        13470,
        62442,
        None,
        990,
        "Conferir medicamento",
        "Validar a dose.",
        "t3590",
    )

    assert issue_id == 812
    assert cursor.procedure == "INTERFACE_AUDITORIA_PENDENCIAS_PCK.CRIAR"
    assert cursor.parameters[:-1] == [
        9885,
        13470,
        62442,
        None,
        990,
        "Conferir medicamento",
        "Validar a dose.",
        "t3590",
    ]
    assert connection.commits == 1
    assert cursor.closed


def test_update_resolution_and_delete_use_separate_package_actions():
    for action, call in (
        ("ALTERAR", lambda connection: update_pending_issue(connection, 9885, 812, "Título", "Texto", "t3590")),
        ("DEFINIR_RESOLVIDA", lambda connection: set_pending_issue_resolved(connection, 9885, 812, True, "t3590")),
        ("EXCLUIR", lambda connection: delete_pending_issue(connection, 9885, 812, "t3590")),
    ):
        cursor = FakeCursor()
        connection = FakeConnection(cursor)
        call(connection)
        assert cursor.procedure == f"INTERFACE_AUDITORIA_PENDENCIAS_PCK.{action}"
        assert connection.commits == 1
        assert cursor.closed


def test_oracle_resolution_error_becomes_conflict_and_rolls_back():
    class OracleError:
        code = 20013

    class FailingCursor(FakeCursor):
        def callproc(self, _procedure, _parameters):
            raise oracledb.DatabaseError(OracleError())

    connection = FakeConnection(FailingCursor())

    try:
        update_pending_issue(connection, 9885, 812, "Título", "Texto", "t3590")
    except PendingIssueDataError as error:
        assert error.status_code == 409
        assert "Reabra" in str(error)
    else:
        raise AssertionError("A edição de uma pendência resolvida deve ser bloqueada.")

    assert connection.rollbacks == 1
