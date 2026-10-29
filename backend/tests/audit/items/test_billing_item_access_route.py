import oracledb
import pytest

from app.services.audit.items.billing_item_access_route import (
    get_billing_item_access_routes,
    update_billing_item_access_route,
)


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, rows=None, error=None):
        self.rows = rows or []
        self.error = error
        self.calls = []
        self.closed = False
        self.result_cursor = None

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error
        if name.endswith("OBTER_VIAS_ACESSO"):
            self.result_cursor = FakeResultCursor(self.rows)
            parameters[-1].value = self.result_cursor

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


def test_lists_access_routes_through_the_honorarium_package():
    cursor = FakeCursor([("M", "Múltipla"), ("U", "Única")])

    assert get_billing_item_access_routes(FakeConnection(cursor)) == [
        {"code": "M", "description": "Múltipla"},
        {"code": "U", "description": "Única"},
    ]
    assert cursor.calls[0][0] == "INTERFACE_AUDITORIA_HONORARIOS_PCK.OBTER_VIAS_ACESSO"
    assert cursor.result_cursor.closed
    assert cursor.closed


def test_updates_access_route_through_package_with_full_item_context():
    cursor = FakeCursor()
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

    assert cursor.calls == [
        (
            "INTERFACE_AUDITORIA_HONORARIOS_PCK.ALTERAR_VIA_ACESSO",
            [3702, 801, 5546, 36975, 62, 1, "M", "t3590"],
        )
    ]
    assert connection.rollbacks == 0
    assert cursor.closed


@pytest.mark.parametrize(
    ("oracle_code", "message"),
    [
        ("ORA-20981", "via de acesso selecionada não está disponível"),
        ("ORA-20982", "não pertence aos honorários"),
    ],
)
def test_translates_package_validation_errors(oracle_code, message):
    cursor = FakeCursor(error=oracledb.DatabaseError(oracle_code))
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
    assert cursor.closed
