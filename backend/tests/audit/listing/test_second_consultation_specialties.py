import json

import oracledb

from app.services.audit.listing.second_consultation_specialties import (
    get_current_provider_specialties,
)


class FakeVariable:
    def __init__(self, value=None):
        self.value = value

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
    def __init__(self, batches):
        self.batches = iter(batches)
        self.calls = []
        self.results = []
        self.closed = False

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        result = next(self.batches)
        self.results.append(result)
        parameters[-1].value = result

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


def test_get_current_provider_specialties_normalizes_values_and_primary_flag():
    result_cursor = FakeResultCursor(
        [
            (12, " 01 ", " Cardiologia ", "s", 1),
            (12, None, None, "N", 2),
            (24, "02", "Dermatologia", "x", 1),
        ]
    )
    cursor = FakeCursor([result_cursor])

    result = get_current_provider_specialties(FakeConnection(cursor), {24, 12, 12, 0})

    assert (
        cursor.calls[0][0] == "INTERFACE_AUDITORIA_PRESTADOR_PCK.OBTER_ESPECIALIDADES"
    )
    assert json.loads(cursor.calls[0][1][0]) == [12, 24]
    assert result == {
        12: [
            {"code": "01", "description": "Cardiologia", "isPrimary": True},
            {"code": "", "description": "", "isPrimary": False},
        ],
        24: [{"code": "02", "description": "Dermatologia", "isPrimary": False}],
    }
    assert result_cursor.closed
    assert cursor.closed


def test_get_current_provider_specialties_splits_large_id_sets_into_batches():
    first = FakeResultCursor([(1, "01", "Especialidade 1", "S", 1)])
    second = FakeResultCursor([(501, "02", "Especialidade 501", "N", 2)])
    cursor = FakeCursor([first, second])

    result = get_current_provider_specialties(
        FakeConnection(cursor), set(range(1, 502))
    )

    assert len(cursor.calls) == 2
    assert len(json.loads(cursor.calls[0][1][0])) == 500
    assert json.loads(cursor.calls[1][1][0]) == [501]
    assert result[1][0]["isPrimary"] is True
    assert result[501][0]["description"] == "Especialidade 501"
    assert first.closed and second.closed and cursor.closed


def test_get_current_provider_specialties_returns_empty_for_empty_provider_set():
    cursor = FakeCursor([])

    assert get_current_provider_specialties(FakeConnection(cursor), {0}) == {}
    assert cursor.calls == []
    assert cursor.closed


def test_get_current_provider_specialties_closes_resources_after_package_error():
    class ErrorCursor(FakeCursor):
        def callproc(self, name, parameters):
            raise oracledb.DatabaseError("ORA-00999: falha")

    cursor = ErrorCursor([])

    try:
        get_current_provider_specialties(FakeConnection(cursor), {12})
    except oracledb.DatabaseError:
        pass
    else:
        raise AssertionError("A falha Oracle deveria ser propagada")

    assert cursor.closed
