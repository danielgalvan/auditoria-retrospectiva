from types import SimpleNamespace

import oracledb
import pytest

from app.services.audit.items.account_cid_data import (
    get_account_cid,
    search_cids,
    update_account_audited_cid,
)


class Out:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResult:
    def __init__(self, rows):
        self.rows = rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows

    def close(self):
        pass


class FakeCursor:
    def __init__(self, connection):
        self.connection = connection
        self.closed = False

    def var(self, _):
        return Out()

    def callproc(self, name, params):
        self.connection.calls.append((name, params))
        procedure = name.rsplit(".", maxsplit=1)[-1]
        output = params[-1]

        if procedure == "OBTER_CONTA":
            output.value = FakeResult(
                [self.connection.account_row]
                if self.connection.account_row is not None
                else []
            )
        elif procedure == "OBTER_AUDITADOS":
            output.value = FakeResult(self.connection.audited_rows)
        elif procedure == "PESQUISAR":
            output.value = FakeResult(self.connection.search_rows)
        elif procedure == "SALVAR_POSICAO":
            _, position, cid, _, output_value = params
            self.connection.audited_rows = [
                row for row in self.connection.audited_rows if row[0] != position
            ] + [(position, cid, "Descrição")]
            output_value.value = cid
        elif procedure == "EXCLUIR_POSICAO":
            _, position, output_value = params
            if position == 1 and any(
                row[0] > 1 for row in self.connection.audited_rows
            ):
                raise oracledb.DatabaseError(
                    SimpleNamespace(
                        code=20002,
                        message="ORA-20002: Remova os CIDs secundários antes do CID principal.",
                    )
                )
            remaining_rows = sorted(
                (row for row in self.connection.audited_rows if row[0] != position),
                key=lambda row: row[0],
            )
            self.connection.audited_rows = [
                (new_position, code, description)
                for new_position, (_, code, description) in enumerate(remaining_rows, 1)
            ]
            output_value.value = "OK"

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, account_row=None, audited_rows=None, search_rows=None):
        self.account_row = account_row
        self.audited_rows = list(audited_rows or [])
        self.search_rows = list(search_rows or [])
        self.calls = []
        self.cursors = []
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        cursor = FakeCursor(self)
        self.cursors.append(cursor)
        return cursor

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True


def test_get_account_cid_returns_provider_and_all_audited_positions():
    connection = FakeConnection(
        account_row=("Z479", "Seguimento ortopédico", "M17", "Gonartrose"),
        audited_rows=[(1, "M17", "Gonartrose"), (3, "M16", "Coxartrose")],
    )

    result = get_account_cid(connection, 8355, 2922, 9777)

    assert result == {
        "code": "Z479",
        "description": "Seguimento ortopédico",
        "display": "Z479 – Seguimento ortopédico",
        "auditedCid": "M17 – Gonartrose",
        "auditedCids": [
            {
                "position": 1,
                "code": "M17",
                "description": "Gonartrose",
                "display": "M17 – Gonartrose",
            },
            {
                "position": 3,
                "code": "M16",
                "description": "Coxartrose",
                "display": "M16 – Coxartrose",
            },
        ],
    }
    assert connection.calls[0][0].endswith("OBTER_CONTA")
    assert connection.calls[0][1][:3] == [8355, 2922, 9777]
    assert connection.calls[1][0].endswith("OBTER_AUDITADOS")
    assert all(cursor.closed for cursor in connection.cursors)


def test_update_account_audited_cid_saves_the_requested_position():
    connection = FakeConnection()

    result = update_account_audited_cid(connection, 8355, "M17", "t3590", 2)

    assert connection.calls[0][0].endswith("SALVAR_POSICAO")
    assert connection.calls[0][1][:4] == [8355, 2, "M17", "t3590"]
    assert result == {
        "auditedCid": "",
        "auditedCids": [
            {
                "position": 2,
                "code": "M17",
                "description": "Descrição",
                "display": "M17 – Descrição",
            }
        ],
    }
    assert connection.committed
    assert all(cursor.closed for cursor in connection.cursors)


def test_update_account_audited_cid_deletes_only_the_requested_position():
    connection = FakeConnection(
        audited_rows=[(1, "M17", "Gonartrose"), (2, "M16", "Coxartrose")]
    )

    result = update_account_audited_cid(connection, 8355, "", "t3590", 2)

    assert connection.calls[0][0].endswith("EXCLUIR_POSICAO")
    assert connection.calls[0][1][:2] == [8355, 2]
    assert result == {
        "auditedCid": "M17 – Gonartrose",
        "auditedCids": [
            {
                "position": 1,
                "code": "M17",
                "description": "Gonartrose",
                "display": "M17 – Gonartrose",
            }
        ],
    }
    assert connection.committed


def test_update_account_audited_cid_promotes_secondary_two_when_secondary_one_is_deleted():
    connection = FakeConnection(
        audited_rows=[
            (1, "M17", "Gonartrose"),
            (2, "M16", "Coxartrose"),
            (3, "M15", "Gonartrose juvenil"),
        ]
    )

    result = update_account_audited_cid(connection, 8355, "", "t3590", 2)

    assert [(item["position"], item["code"]) for item in result["auditedCids"]] == [
        (1, "M17"),
        (2, "M15"),
    ]
    assert result["auditedCid"] == "M17 – Gonartrose"


def test_update_account_audited_cid_refuses_to_delete_primary_with_secondaries():
    connection = FakeConnection(
        audited_rows=[(1, "M17", "Gonartrose"), (2, "M16", "Coxartrose")]
    )

    with pytest.raises(ValueError, match="Remova os CIDs secundários"):
        update_account_audited_cid(connection, 8355, "", "t3590", 1)

    assert connection.calls[0][0].endswith("EXCLUIR_POSICAO")
    assert len(connection.calls) == 1
    assert not connection.committed
    assert connection.rolled_back


def test_search_cids_uses_package():
    connection = FakeConnection(
        search_rows=[("Z479", "Seguimento ortopédico não especificado")]
    )

    assert search_cids(connection, "ortopédico") == [
        {"code": "Z479", "description": "Seguimento ortopédico não especificado"}
    ]
    assert connection.calls[0][0].endswith("PESQUISAR")
