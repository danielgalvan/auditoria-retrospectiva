import json

import oracledb
import pytest

from app.services.admin.catalogs.catalog_filter_preferences import (
    get_catalog_filter_preference,
    save_catalog_filter_preference,
)


class FakeVar:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value

    def setvalue(self, _position, value):
        self.value = value


class FakeLob:
    def __init__(self, value):
        self.value = value

    def read(self):
        return self.value


class FakeResultCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, connection):
        self.connection = connection
        self.closed = False
        self.result_cursor = None

    def var(self, variable_type):
        assert variable_type in {
            oracledb.CURSOR,
            oracledb.DB_TYPE_CLOB,
            oracledb.NUMBER,
        }
        return FakeVar()

    def callproc(self, name, parameters):
        self.connection.calls.append((name, parameters))
        if self.connection.error:
            raise self.connection.error
        if name.endswith(".OBTER"):
            self.result_cursor = FakeResultCursor(self.connection.row)
            parameters[3].value = self.result_cursor
        else:
            self.connection.saved_json = parameters[3].getvalue()
            parameters[4].value = self.connection.sequence

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, row=None, sequence=36, error=None):
        self.row = row
        self.sequence = sequence
        self.error = error
        self.calls = []
        self.cursors = []
        self.saved_json = None
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        cursor = FakeCursor(self)
        self.cursors.append(cursor)
        return cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


@pytest.mark.parametrize(
    ("context", "classification", "context_code", "expected_classification"),
    [
        ("classifications", None, "C", 0),
        ("groups", 10, "G", 10),
        ("profiles", None, "P", 0),
    ],
)
def test_get_uses_session_user_and_allowed_context(
    context, classification, context_code, expected_classification
):
    filters = {"search": "ACM", "status": "active"}
    connection = FakeConnection(
        row=(58, "DANIEL", context_code, expected_classification, FakeLob(json.dumps(filters)), None, "updated")
    )

    result = get_catalog_filter_preference(
        connection,
        {"username": " daniel "},
        context,
        classification,
    )

    name, params = connection.calls[0]
    assert name.endswith(".OBTER")
    assert tuple(params[:3]) == ("DANIEL", context_code, expected_classification)
    assert result == {
        "context": context,
        "classificationSequence": classification,
        "found": True,
        "preferenceSequence": 58,
        "filters": filters,
        "updatedAt": "updated",
    }
    assert connection.cursors[0].closed is True
    assert connection.cursors[0].result_cursor.closed is True


def test_get_returns_empty_state_when_user_has_no_saved_filters():
    connection = FakeConnection()

    result = get_catalog_filter_preference(
        connection, {"username": "ana"}, "groups", 10
    )

    assert result == {
        "context": "groups",
        "classificationSequence": 10,
        "found": False,
        "preferenceSequence": None,
        "filters": None,
        "updatedAt": None,
    }
    assert connection.cursors[0].result_cursor.closed is True


@pytest.mark.parametrize(
    ("context", "classification"),
    [
        ("unknown", None),
        ("groups", None),
        ("groups", 0),
        ("groups", -1),
        ("groups", 10_000_000_000),
        ("groups", True),
        ("profiles", 10),
        ("classifications", 10),
    ],
)
def test_invalid_context_or_classification_is_rejected_before_oracle(
    context, classification
):
    connection = FakeConnection()

    with pytest.raises(ValueError):
        get_catalog_filter_preference(
            connection, {"username": "ana"}, context, classification
        )

    assert connection.calls == []
    assert connection.cursors == []


def test_missing_session_username_is_rejected_before_oracle():
    connection = FakeConnection()

    with pytest.raises(LookupError, match="usuário da sessão"):
        get_catalog_filter_preference(connection, {}, "profiles")

    assert connection.calls == []


def test_save_passes_session_identity_serializes_filters_and_commits():
    connection = FakeConnection(sequence=41)
    filters = {"search": "Enfermagem", "role": "E"}

    result = save_catalog_filter_preference(
        connection,
        {"username": " ana "},
        "groups",
        filters,
        10,
    )

    name, params = connection.calls[0]
    assert name.endswith(".SALVAR")
    assert tuple(params[:3]) == ("ANA", "G", 10)
    assert connection.saved_json == json.dumps(
        filters, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    )
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert result == {
        "saved": True,
        "context": "groups",
        "classificationSequence": 10,
        "preferenceSequence": 41,
        "filters": filters,
    }
    assert connection.cursors[0].closed is True


def test_save_rolls_back_and_closes_cursor_on_oracle_error():
    connection = FakeConnection(error=oracledb.DatabaseError("ORA-20115: failed"))

    with pytest.raises(RuntimeError, match="Não foi possível salvar"):
        save_catalog_filter_preference(
            connection, {"username": "ana"}, "profiles", {"role": "G"}
        )

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursors[0].closed is True


def test_save_rejects_non_json_values_without_opening_transaction():
    connection = FakeConnection()

    with pytest.raises(ValueError, match="JSON válidos"):
        save_catalog_filter_preference(
            connection, {"username": "ana"}, "profiles", {"value": float("nan")}
        )

    assert connection.calls == []
    assert connection.commits == 0
    assert connection.rollbacks == 0
