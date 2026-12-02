import json

import oracledb
import pytest

from app.services.admin.profiles import profile_auditors_data as service


class FakeCursor:
    def __init__(self, rows=None, outputs=None, error=None):
        self.rows = rows or []
        self.outputs = outputs or []
        self.error = error
        self.closed = False
        self.calls = []

    def var(self, *_args, **_kwargs):
        cursor = self
        index = len([call for call in self.calls if call[0] == "var"])
        class Output:
            def getvalue(self):
                return cursor.outputs[index] if index < len(cursor.outputs) else None
        self.calls.append(("var", _args, _kwargs))
        return Output()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, rows=None, outputs=None, error=None):
        self.cursor_instance = FakeCursor(rows, outputs, error)
        self.result_cursor = FakeResultCursor(rows or [])
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def test_get_profile_catalog_maps_role_and_unavailable_profiles(monkeypatch):
    rows = [
        (42, "Perfil Médico", "M", "Médica", "A", "S"),
        (43, "Perfil antigo", "G", "Gestão", "A", "N"),
        (44, "Perfil novo", None, None, "N", "S"),
        (45, "Perfil inativo", "E", "Enfermagem", "I", "S"),
    ]
    source_cursor = FakeResultCursor(rows)
    connection = FakeConnection(
        rows=rows
    )
    connection.cursor_instance.outputs = [source_cursor]
    monkeypatch.setattr(oracledb, "CURSOR", object())

    result = service.get_profile_catalog(connection, "perfi")

    assert [item["status"] for item in result] == [
        "active",
        "unavailable",
        "unconfigured",
        "inactive",
    ]
    assert result[0]["roleName"] == "Médica"
    assert result[1]["eligible"] is False
    assert result[2]["role"] is None
    assert result[2]["configurationStatus"] is None
    assert connection.cursor_instance.calls[0][0] == "var"
    assert connection.cursor_instance.calls[1][0].endswith("OBTER_CATALOGO")
    assert source_cursor.closed is True
    assert connection.cursor_instance.closed is True


@pytest.mark.parametrize(
    ("outputs", "expected"),
    [(["S   ", "S   ", "G"], {"bootstrapMode": True, "canManage": True, "bootstrapRole": "G"}), (["N   ", "N   ", None], {"bootstrapMode": False, "canManage": False, "bootstrapRole": None})],
)
def test_get_profile_catalog_access_maps_oracle_flags(outputs, expected):
    connection = FakeConnection(outputs=outputs)

    assert service.get_profile_catalog_access(connection, "u1", 42) == expected
    procedure_call = connection.cursor_instance.calls[-1]
    assert procedure_call[0].endswith("OBTER_ACESSO")
    assert procedure_call[1][:2] == ["u1", 42]
    assert len(procedure_call[1]) == 5
    assert connection.cursor_instance.closed is True


def test_save_profile_roles_commits_all_selected_profiles():
    connection = FakeConnection(outputs=[2])

    result = service.save_profile_roles(connection, [12, 13], "G", "u1")

    assert result == 2
    calls = [call for call in connection.cursor_instance.calls if call[0].endswith("SALVAR_PAPEIS")]
    assert len(calls) == 1
    assert calls[0][1][:3] == [json.dumps([12, 13], separators=(",", ":")), "G", "u1"]
    assert calls[0][1][3] is not None
    assert len([call for call in connection.cursor_instance.calls if call[0] == "var"]) == 1
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert connection.cursor_instance.closed is True


def test_bulk_save_rolls_back_and_maps_last_manager_error():
    connection = FakeConnection(error=oracledb.DatabaseError("ORA-20024"))

    with pytest.raises(ValueError, match="último perfil Gestão"):
        service.save_profile_roles(connection, [12], "E", "u1")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursor_instance.closed is True


def test_save_profile_role_maps_missing_catalog_profile():
    connection = FakeConnection(error=oracledb.DatabaseError("ORA-20023"))

    with pytest.raises(LookupError, match="catálogo do Tasy"):
        service.save_profile_role(connection, 999, "M", "u1")

    assert connection.rollbacks == 1
    assert connection.cursor_instance.closed is True


def test_inactivate_and_delete_commit_local_configuration_changes():
    inactivate_connection = FakeConnection()
    delete_connection = FakeConnection()

    service.inactivate_profile_role(inactivate_connection, 12, "u1")
    service.delete_profile_role(delete_connection, 12)

    assert inactivate_connection.cursor_instance.calls[0][1] == [12, "u1"]
    assert inactivate_connection.commits == 1
    assert delete_connection.cursor_instance.calls[0][1] == [12]
    assert delete_connection.commits == 1


@pytest.mark.parametrize(
    ("operation", "oracle_error", "expected_message"),
    [
        (
            "inactivate",
            "ORA-20025",
            "Configuração ativa do perfil não encontrada",
        ),
        (
            "delete",
            "ORA-20026",
            "Configuração do perfil não encontrada",
        ),
    ],
)
def test_inactivate_and_delete_rollback_when_configuration_is_missing(
    operation, oracle_error, expected_message
):
    connection = FakeConnection(error=oracledb.DatabaseError(oracle_error))

    with pytest.raises(LookupError, match=expected_message):
        if operation == "inactivate":
            service.inactivate_profile_role(connection, 12, "u1")
        else:
            service.delete_profile_role(connection, 12)

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursor_instance.closed is True
