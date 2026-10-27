import oracledb
import pytest

from app.services.audit.items.billing_item_access_route import (
    get_billing_item_access_routes,
    update_billing_item_access_route,
)


class FakeCursor:
    def __init__(self, fetchall_rows=None, fetchone_rows=None, error=None):
        self.fetchall_rows = fetchall_rows or []
        self.fetchone_rows = list(fetchone_rows or [])
        self.error = error
        self.executions = []
        self.calls = []
        self.closed = False

    def execute(self, sql, **parameters):
        self.executions.append((sql, parameters))
        if self.error:
            raise self.error

    def fetchall(self):
        return self.fetchall_rows

    def fetchone(self):
        return self.fetchone_rows.pop(0)

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def rollback(self):
        self.rollbacks += 1


def test_lists_access_routes_and_closes_cursor():
    cursor = FakeCursor(fetchall_rows=[("M", "Múltipla"), ("U", "Única")])

    assert get_billing_item_access_routes(FakeConnection(cursor)) == [
        {"code": "M", "description": "Múltipla"},
        {"code": "U", "description": "Única"},
    ]
    assert "cd_dominio = 1268" in cursor.executions[0][0]
    assert cursor.closed


def test_updates_access_route_only_for_available_honorarium_item():
    cursor = FakeCursor(fetchone_rows=[(1,), (1,)])
    connection = FakeConnection(cursor)

    update_billing_item_access_route(
        connection,
        audit_number=3702,
        transaction_id=801,
        account_number=5546,
        procedure_account_id=36975,
        group_sequence=62,
        establishment=1,
        access_route_code="M",
        username="t3590",
    )

    assert cursor.executions[0][1] == {"access_route_code": "M"}
    assert cursor.executions[1][1] == {
        "audit_number": 3702,
        "transaction_id": 801,
        "account_number": 5546,
        "procedure_account_id": 36975,
    }
    assert cursor.calls == [
        ("TASY.PLS_ALTERAR_VIA_ACESSO_MANUAL", [36975, 3702, 62, "M", 1, "t3590"])
    ]
    assert connection.rollbacks == 0
    assert cursor.closed


@pytest.mark.parametrize(
    ("fetchone_rows", "message"),
    [
        ([(0,)], "via de acesso selecionada não está disponível"),
        ([(1,), (0,)], "não pertence aos honorários"),
    ],
)
def test_rejects_unavailable_route_or_item_and_rolls_back(fetchone_rows, message):
    cursor = FakeCursor(fetchone_rows=fetchone_rows)
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=message):
        update_billing_item_access_route(
            connection,
            audit_number=3702,
            transaction_id=801,
            account_number=5546,
            procedure_account_id=36975,
            group_sequence=62,
            establishment=1,
            access_route_code="M",
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert cursor.calls == []
    assert cursor.closed


def test_rolls_back_and_propagates_oracle_failures_while_updating():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-00942: tabela inexistente"))
    connection = FakeConnection(cursor)

    with pytest.raises(oracledb.DatabaseError):
        update_billing_item_access_route(
            connection,
            audit_number=3702,
            transaction_id=801,
            account_number=5546,
            procedure_account_id=36975,
            group_sequence=62,
            establishment=1,
            access_route_code="M",
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert cursor.closed
