from types import SimpleNamespace

import oracledb
import pytest

from app.services.audit.items.billing_item_checks import (
    BillingItemChecklistError,
    get_billing_item_checks,
    set_all_billing_item_checks,
    set_billing_item_check,
)


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeOutputVariable:
    def __init__(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, result_cursor=None, error=None):
        self.result_cursor = result_cursor
        self.error = error
        self.closed = False

    def var(self, _kind):
        return FakeOutputVariable(self.result_cursor)

    def callproc(self, name, parameters):
        self.procedure = (name, parameters)
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def test_get_billing_item_checks_maps_rows_and_closes_both_cursors():
    result_cursor = FakeResultCursor([("P", 42, "S"), ("M", 84, "N")])
    cursor = FakeCursor(result_cursor)
    connection = FakeConnection(cursor)

    result = get_billing_item_checks(connection, 9885, 2077)

    assert result == [
        {"itemType": "P", "sourceId": "42", "checked": True, "explicit": True},
        {"itemType": "M", "sourceId": "84", "checked": False, "explicit": True},
    ]
    assert cursor.procedure[0] == "INTERFACE_AUDITORIA_ITEM_CHECK_PCK.OBTER_STATUS"
    assert cursor.procedure[1][:2] == [9885, 2077]
    assert result_cursor.closed is True
    assert cursor.closed is True


def test_get_billing_item_checks_translates_oracle_validation_and_closes_cursor():
    error = oracledb.DatabaseError(SimpleNamespace(code=20041))
    cursor = FakeCursor(error=error)

    with pytest.raises(BillingItemChecklistError, match="transação de itens"):
        get_billing_item_checks(FakeConnection(cursor), 9885, 2077)

    assert cursor.closed is True


def test_set_billing_item_check_calls_package_and_commits():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    set_billing_item_check(connection, 9885, 2077, "P", 42, True, "t3590")

    assert cursor.procedure == (
        "INTERFACE_AUDITORIA_ITEM_CHECK_PCK.MARCAR_ITEM",
        [9885, 2077, "P", 42, "S", "t3590"],
    )
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed is True


def test_set_billing_item_check_rolls_back_and_translates_oracle_validation():
    error = oracledb.DatabaseError(SimpleNamespace(code=20042))
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(BillingItemChecklistError, match="não pertence"):
        set_billing_item_check(connection, 9885, 2077, "P", 42, False, "t3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True


def test_set_all_billing_item_checks_calls_package_and_commits():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    set_all_billing_item_checks(connection, 9885, 2077, False, "t3590")

    assert cursor.procedure == (
        "INTERFACE_AUDITORIA_ITEM_CHECK_PCK.MARCAR_TODOS",
        [9885, 2077, "N", "t3590"],
    )
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed is True


def test_set_all_billing_item_checks_rolls_back_unexpected_failures():
    cursor = FakeCursor(error=RuntimeError("oracle unavailable"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="oracle unavailable"):
        set_all_billing_item_checks(connection, 9885, 2077, True, "t3590")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed is True
