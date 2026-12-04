from datetime import datetime

import oracledb
import pytest

from app.services.audit.items import second_consultation_decisions as decisions
from app.services.audit.items import (
    second_consultation_item_decisions as item_decisions,
)


class FakeVariable:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, row=None, rows=None):
        self.row = row
        self.rows = rows or []
        self.closed = False

    def fetchone(self):
        return self.row

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, result_cursor=None, error=None, processed_items=0):
        self.result_cursor = result_cursor
        self.error = error
        self.processed_items = processed_items
        self.calls = []
        self.closed = False

    def var(self, _type):
        return FakeVariable(self.result_cursor)

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error
        if name.endswith("APLICAR_DECISAO_SEGUNDA_CONSULTA_GUIA"):
            parameters[-1].value = self.processed_items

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


def test_get_second_consultation_decision_maps_row_and_closes_cursors():
    updated_at = datetime(2026, 11, 25, 10, 30)
    result_cursor = FakeResultCursor((" glosar ", None, " t3590 ", updated_at))
    cursor = FakeCursor(result_cursor)
    connection = FakeConnection(cursor)

    result = decisions.get_second_consultation_decision(connection, 5848, 443)

    assert result == {
        "decision": "glosar",
        "complement": "",
        "username": "t3590",
        "updatedAt": updated_at.isoformat(),
    }
    assert cursor.calls[0][0] == "INTERFACE_AUD_SEG_CONS_DEC_PCK.OBTER_DECISAO"
    assert cursor.calls[0][1][:2] == [5848, 443]
    assert result_cursor.closed
    assert cursor.closed


def test_get_second_consultation_decision_returns_none_when_package_has_no_row():
    result_cursor = FakeResultCursor()
    cursor = FakeCursor(result_cursor)

    assert (
        decisions.get_second_consultation_decision(FakeConnection(cursor), 5848, 443)
        is None
    )
    assert result_cursor.closed
    assert cursor.closed


def test_get_second_consultation_decision_closes_cursor_when_oracle_fails():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-00999: falha"))

    with pytest.raises(oracledb.DatabaseError):
        decisions.get_second_consultation_decision(FakeConnection(cursor), 5848, 443)

    assert cursor.closed


def test_save_second_consultation_decision_commits_and_returns_saved_value(monkeypatch):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)
    saved = {"decision": "liberar", "complement": "revisado"}
    monkeypatch.setattr(decisions, "get_second_consultation_decision", lambda *_: saved)
    result = decisions.save_second_consultation_decision(
        connection, 5848, 443, "liberar", "revisado", "t3590"
    )

    assert result == saved
    assert cursor.calls == [
        (
            "INTERFACE_AUD_SEG_CONS_DEC_PCK.SALVAR_DECISAO",
            [5848, 443, "liberar", "revisado", "t3590"],
        )
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


@pytest.mark.parametrize(
    ("oracle_code", "message"),
    [
        (20041, "Informe análise, guia e usuário válidos."),
        (20042, "Decisão de Segunda Consulta inválida."),
        (20043, "A guia informada não pertence à análise."),
    ],
)
def test_save_second_consultation_decision_translates_known_oracle_errors(
    oracle_code, message
):
    cursor = FakeCursor(error=oracledb.DatabaseError(f"ORA-{oracle_code}: erro"))
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=message):
        decisions.save_second_consultation_decision(
            connection, 5848, 443, "liberar", "", "t3590"
        )

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed


@pytest.mark.parametrize(
    "error", [oracledb.DatabaseError("ORA-00999: falha"), RuntimeError("falha")]
)
def test_save_second_consultation_decision_rolls_back_unexpected_errors(error):
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(type(error)):
        decisions.save_second_consultation_decision(
            connection, 5848, 443, "liberar", "", "t3590"
        )

    assert connection.rollbacks == 1
    assert cursor.closed


def test_item_decision_rejects_analysis_without_materialized_billing_items(monkeypatch):
    monkeypatch.setattr(item_decisions, "has_billing_items_source", lambda *_: False)
    connection = FakeConnection(FakeCursor())

    with pytest.raises(ValueError, match="itens da conta não estão disponíveis"):
        item_decisions.apply_second_consultation_item_decision(
            connection, 5848, 443, "glosar", "", "t3590", {}, 203, 1
        )

    assert connection.fake_cursor.calls == []


def test_item_decision_uses_saved_transaction_and_normalizes_user_and_complement(
    monkeypatch,
):
    monkeypatch.setattr(item_decisions, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(item_decisions, "get_saved_billing_transaction", lambda *_: 321)
    monkeypatch.setattr(
        item_decisions, "activate_billing_items", lambda *_: pytest.fail()
    )
    cursor = FakeCursor(processed_items=4)
    connection = FakeConnection(cursor)

    result = item_decisions.apply_second_consultation_item_decision(
        connection,
        5848,
        443,
        "glosar",
        "  motivo  ",
        "  t3590  ",
        {"audit_billing_transaction_ids": {"other": 10}},
        203,
        1,
    )

    parameters = cursor.calls[0][1]
    assert result == 4
    assert parameters == [
        5848,
        321,
        443,
        "glosar",
        203,
        1,
        "T3590",
        "motivo",
        parameters[-1],
    ]
    assert connection.rollbacks == 0
    assert cursor.closed


def test_item_decision_activates_items_and_persists_transaction_in_session(monkeypatch):
    monkeypatch.setattr(item_decisions, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(
        item_decisions, "get_saved_billing_transaction", lambda *_: None
    )
    monkeypatch.setattr(item_decisions, "activate_billing_items", lambda *_: 654)
    session = {"audit_billing_transaction_ids": {"other": 10}}
    cursor = FakeCursor(processed_items=2)
    connection = FakeConnection(cursor)

    result = item_decisions.apply_second_consultation_item_decision(
        connection, 5848, 443, "liberar", "", "t3590", session, 203, 1
    )

    assert result == 2
    assert session["audit_billing_transaction_ids"] == {"other": 10, "5848": 654}
    assert session["audit_billing_transaction_id"] == 654
    assert cursor.calls[0][1][1] == 654


@pytest.mark.parametrize("oracle_code", [20026, 20029])
def test_item_decision_translates_package_validation_errors(monkeypatch, oracle_code):
    monkeypatch.setattr(item_decisions, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(item_decisions, "get_saved_billing_transaction", lambda *_: 321)

    class OracleDetail:
        code = oracle_code
        message = f"ORA-{oracle_code}: motivo de teste"

    cursor = FakeCursor(error=oracledb.DatabaseError(OracleDetail()))
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match="motivo de teste"):
        item_decisions.apply_second_consultation_item_decision(
            connection, 5848, 443, "glosar", "", "t3590", {}, 203, 1
        )

    assert connection.rollbacks == 1
    assert cursor.closed


@pytest.mark.parametrize(
    "error", [oracledb.DatabaseError("ORA-00999: falha"), RuntimeError("falha")]
)
def test_item_decision_rolls_back_unexpected_errors(monkeypatch, error):
    monkeypatch.setattr(item_decisions, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(item_decisions, "get_saved_billing_transaction", lambda *_: 321)
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(type(error)):
        item_decisions.apply_second_consultation_item_decision(
            connection, 5848, 443, "glosar", "", "t3590", {}, 203, 1
        )

    assert connection.rollbacks == 1
    assert cursor.closed
