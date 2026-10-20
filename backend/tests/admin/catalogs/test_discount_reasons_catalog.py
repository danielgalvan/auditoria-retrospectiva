from datetime import date, datetime

import oracledb
import pytest

from app.services.admin.catalogs import discount_reasons_catalog as service
from app.services.common.oracle_values import iso_date_value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, rows=(), error=None):
        self.rows = rows
        self.error = error
        self.closed = False
        self.calls = []
        self.result_cursor = None

    def var(self, _type):
        return FakeVariable()

    def callproc(self, procedure, parameters):
        self.calls.append((procedure, parameters))
        if self.error:
            raise self.error
        if parameters and isinstance(parameters[-1], FakeVariable):
            self.result_cursor = FakeResultCursor(self.rows)
            parameters[-1].value = self.result_cursor

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, *cursors):
        self.cursors = list(cursors)
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        return self.cursors.pop(0)

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True


def row(sequence=7, *, active="N", requires_opinion="N", opinion="Parecer"):
    return (
        sequence,
        "  Motivo de teste  ",
        f"  {opinion}  " if opinion is not None else None,
        70,
        active,
        requires_opinion,
        " T3590 ",
        datetime(2026, 9, 30, 14, 15),
    )


def test_catalog_maps_values_closes_cursors_and_formats_dates():
    cursor = FakeCursor(
        [row(), row(8, active="S", requires_opinion="S", opinion=None)]
    )
    connection = FakeConnection(cursor)

    result = service.get_discount_reason_catalog(connection, 3, "N")

    assert result == [
        {
            "sequence": 7,
            "description": "Motivo de teste",
            "opinion": "Parecer",
            "configurationSequence": 70,
            "active": False,
            "requiresOpinion": False,
            "updatedBy": "T3590",
            "updatedAt": "2026-09-30T14:15:00",
        },
        {
            "sequence": 8,
            "description": "Motivo de teste",
            "opinion": "",
            "configurationSequence": 70,
            "active": True,
            "requiresOpinion": True,
            "updatedBy": "T3590",
            "updatedAt": "2026-09-30T14:15:00",
        },
    ]
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK.OBTER_CATALOGO"
    assert cursor.calls[0][1][:2] == [3, "N"]
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True
    assert iso_date_value(date(2026, 10, 1)) == "2026-10-01"
    assert iso_date_value("legacy date") == "legacy date"
    assert iso_date_value(None) is None


def test_catalog_closes_cursor_when_oracle_call_fails():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-00942: tabela ausente"))

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        service.get_discount_reason_catalog(FakeConnection(cursor), 3, "N")

    assert cursor.closed is True


def test_save_individual_serializes_flags_updates_opinion_and_commits():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    service.save_discount_reason(
        connection,
        3,
        "S",
        7,
        True,
        False,
        "t3590",
        "Parecer ajustado",
        True,
    )

    assert cursor.calls == [
        (
            "INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK.SALVAR_MOTIVO",
            [7, 3, "S", "S", "N", "Parecer ajustado", "S", "t3590"],
        )
    ]
    assert connection.committed is True
    assert connection.rolled_back is False
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("message", "error_type", "expected_message"),
    [
        ("ORA-20014: não disponível", LookupError, "não encontrado no catálogo"),
        ("ORA-20010: tipo inválido", ValueError, "configuração do motivo são inválidos"),
        ("ORA-00942: inesperado", oracledb.DatabaseError, "ORA-00942"),
    ],
)
def test_save_rolls_back_and_maps_oracle_errors(message, error_type, expected_message):
    cursor = FakeCursor(error=oracledb.DatabaseError(message))
    connection = FakeConnection(cursor)

    with pytest.raises(error_type, match=expected_message):
        service.save_discount_reason(connection, 3, "N", 7, True, True, "t3590")

    assert connection.committed is False
    assert connection.rolled_back is True
    assert cursor.closed is True


def test_save_rolls_back_unexpected_python_errors_and_reraises_them():
    cursor = FakeCursor(error=RuntimeError("falha local"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="falha local"):
        service.save_discount_reason(connection, 3, "N", 7, True, True, "t3590")

    assert connection.rolled_back is True
    assert cursor.closed is True


def test_bulk_preserves_unchanged_fields_and_commits_all_reasons():
    catalog_cursor = FakeCursor([row(7, active="S", requires_opinion="N"), row(8)])
    save_cursor = FakeCursor()
    connection = FakeConnection(catalog_cursor, save_cursor)

    count = service.save_discount_reason_bulk(
        connection,
        3,
        "N",
        [7, 8],
        active=None,
        requires_opinion=True,
        username="t3590",
    )

    assert count == 2
    assert [parameters for _, parameters in save_cursor.calls] == [
        [7, 3, "N", "S", "S", None, "N", "t3590"],
        [8, 3, "N", "N", "S", None, "N", "t3590"],
    ]
    assert connection.committed is True
    assert connection.rolled_back is False
    assert catalog_cursor.result_cursor.closed is True
    assert catalog_cursor.closed is True
    assert save_cursor.closed is True


def test_bulk_rejects_a_reason_missing_from_tasy_before_writing():
    catalog_cursor = FakeCursor([row(7)])
    connection = FakeConnection(catalog_cursor)

    with pytest.raises(LookupError, match="não estão disponíveis"):
        service.save_discount_reason_bulk(
            connection, 3, "N", [7, 99], True, None, "t3590"
        )

    assert connection.committed is False
    assert connection.rolled_back is False
    assert catalog_cursor.closed is True


def test_bulk_rolls_back_when_one_configuration_fails():
    catalog_cursor = FakeCursor([row(7)])
    save_cursor = FakeCursor(error=oracledb.DatabaseError("ORA-20011: flag inválida"))
    connection = FakeConnection(catalog_cursor, save_cursor)

    with pytest.raises(ValueError, match="configuração do motivo"):
        service.save_discount_reason_bulk(
            connection, 3, "N", [7], True, None, "t3590"
        )

    assert connection.committed is False
    assert connection.rolled_back is True
    assert save_cursor.closed is True


def test_bulk_rolls_back_and_reraises_unexpected_errors():
    catalog_cursor = FakeCursor([row(7)])
    save_cursor = FakeCursor(error=RuntimeError("falha inesperada"))
    connection = FakeConnection(catalog_cursor, save_cursor)

    with pytest.raises(RuntimeError, match="falha inesperada"):
        service.save_discount_reason_bulk(
            connection, 3, "N", [7], True, None, "t3590"
        )

    assert connection.rolled_back is True
    assert save_cursor.closed is True
