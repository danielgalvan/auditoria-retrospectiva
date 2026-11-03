import json

import oracledb
import pytest

from app.services.audit.preferences.audit_table_preferences import (
    PreferenceNotFoundError,
    delete_audit_table_preference,
    resolve_audit_table_preference,
    save_audit_table_preference,
)


class FakeOutput:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value

    def setvalue(self, _position, value):
        self.value = value


class FakeResultCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeLob:
    def __init__(self, value):
        self.value = value

    def read(self):
        return self.value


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
        return FakeOutput()

    def callproc(self, name, parameters):
        self.connection.calls.append((name, tuple(parameters[:3])))
        self.connection.last_parameters = parameters
        context_code = "A"
        source_code = None
        if name.endswith(".OBTER_RESOLVIDA"):
            context_code = parameters[1]
            source_code = parameters[2]
            selected_scope = source_code
            if source_code == "AUTO":
                selected_scope = "U"
        elif name.endswith(".OBTER"):
            context_code = parameters[4] if len(parameters) > 4 else "A"
            selected_scope = parameters[1]
        elif name.endswith(".SALVAR"):
            context_code = parameters[6] if len(parameters) > 6 else "A"
            selected_scope = parameters[1]
        elif name.endswith(".EXCLUIR"):
            context_code = parameters[3] if len(parameters) > 3 else "A"
            selected_scope = parameters[1]
        if context_code in {"B", "C"} and parameters[0] != "L":
            raise oracledb.DatabaseError("ORA-20099: tipo de preferência inválido")
        if context_code in {"B", "C"} and selected_scope not in {None, "U"}:
            raise oracledb.DatabaseError("ORA-20100: escopo de preferência inválido")
        if name.endswith(".OBTER_RESOLVIDA"):
            keys = dict(zip(("U", "P", "A"), parameters[3:6]))
            scopes = (
                ("U", "P", "A")
                if source_code == "AUTO" and context_code == "A"
                else ("U",)
                if source_code == "AUTO"
                else (source_code,)
            )
            row = None
            for scope_code in scopes:
                scope_key = keys[scope_code]
                if scope_key is None:
                    continue
                key = (context_code, parameters[0], scope_code, scope_key)
                row = self.connection.rows.get(
                    key,
                    self.connection.rows.get((parameters[0], scope_code, scope_key)),
                )
                if row is not None:
                    break
            output = parameters[6]
            self.result_cursor = FakeResultCursor(row)
            output.value = self.result_cursor
        elif name.endswith(".OBTER"):
            key = (context_code, *parameters[:3])
            output = parameters[3]
            row = self.connection.rows.get(
                key, self.connection.rows.get(tuple(parameters[:3]))
            )
            self.result_cursor = FakeResultCursor(row)
            output.value = self.result_cursor
        elif name.endswith(".SALVAR"):
            if self.connection.error is not None:
                raise self.connection.error
            self.connection.save_requests.append(
                (
                    *parameters[:3],
                    parameters[3].getvalue(),
                    parameters[4],
                )
            )
            parameters[5].value = self.connection.sequence
        elif name.endswith(".EXCLUIR"):
            if self.connection.error is not None:
                raise self.connection.error
            context_code = parameters[3] if len(parameters) > 3 else "A"
            key = (context_code, *parameters[:3])
            if key not in self.connection.rows:
                key = tuple(parameters[:3])
            if key not in self.connection.rows:
                raise oracledb.DatabaseError("ORA-20097: configuração ausente")
            del self.connection.rows[key]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, rows=None, sequence=85, error=None):
        self.rows = rows or {}
        self.sequence = sequence
        self.error = error
        self.calls = []
        self.cursors = []
        self.last_parameters = None
        self.save_requests = []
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


def row(
    preference,
    updated_by="user-last",
    use_lob=False,
    scope="U",
    scope_key="DANIEL",
):
    serialized = json.dumps(preference)
    if use_lob:
        serialized = FakeLob(serialized)
    return (
        1,
        "L",
        scope,
        scope_key,
        serialized,
        "user-created",
        updated_by,
        None,
        None,
    )


def test_auto_resolution_prefers_user_when_user_and_profile_preferences_exist():
    connection = FakeConnection(
        {
            ("L", "U", "DANIEL"): row({"columns": ["user-layout"]}),
            ("L", "P", "42"): row({"columns": ["profile-layout"]}),
        }
    )

    result = resolve_audit_table_preference(
        connection,
        {"username": " daniel ", "profile_code": 42, "profile_role": "E"},
        "layout",
    )

    assert result["source"] == "user"
    assert result["scopeKey"] == "DANIEL"
    assert result["preference"] == {"columns": ["user-layout"]}
    assert [call[1] for call in connection.calls] == [("L", "A", "AUTO")]
    assert connection.last_parameters[3:6] == ["DANIEL", "42", "E"]
    assert connection.cursors[0].closed is True
    assert connection.cursors[0].result_cursor.closed is True


def test_auto_resolution_falls_back_from_user_to_profile_and_closes_cursors():
    connection = FakeConnection(
        {
            ("L", "P", "42"): row(
                {"columns": ["auditNumber"]}, scope="P", scope_key="42"
            ),
        }
    )

    result = resolve_audit_table_preference(
        connection,
        {"username": " daniel ", "profile_code": 42, "profile_role": "E"},
        "layout",
    )

    assert result["source"] == "profile"
    assert result["scopeKey"] == "42"
    assert result["preference"] == {"columns": ["auditNumber"]}
    assert result["updatedBy"] == "user-last"
    assert [call[1] for call in connection.calls] == [("L", "A", "AUTO")]
    assert all(
        cursor.closed and cursor.result_cursor.closed for cursor in connection.cursors
    )


def test_auto_resolution_uses_area_after_user_and_profile_are_missing():
    connection = FakeConnection(
        {("O", "A", "M"): row({"criteria": []}, use_lob=True, scope="A", scope_key="M")}
    )

    result = resolve_audit_table_preference(
        connection,
        {"username": "ana", "profile_code": 77, "profile_role": "m"},
        "multi_sort",
    )

    assert result["source"] == "area"
    assert result["scopeKey"] == "M"
    assert result["preference"] == {"criteria": []}
    assert [call[1] for call in connection.calls] == [("O", "A", "AUTO")]


def test_auto_resolution_uses_system_default_when_no_scope_has_a_saved_preference():
    connection = FakeConnection()

    result = resolve_audit_table_preference(
        connection,
        {"username": "ana", "profile_code": 77, "profile_role": "G"},
        "layout",
    )

    assert result == {
        "source": "system",
        "scopeKey": None,
        "found": False,
        "preference": None,
        "createdBy": None,
        "updatedBy": None,
        "createdAt": None,
        "updatedAt": None,
    }
    assert [call[1] for call in connection.calls] == [("L", "A", "AUTO")]


def test_explicit_source_reads_only_that_scope_and_does_not_fallback():
    connection = FakeConnection()

    result = resolve_audit_table_preference(
        connection,
        {"username": "ana", "profile_code": 77, "profile_role": "G"},
        "layout",
        source="profile",
    )

    assert result["source"] == "profile"
    assert result["found"] is False
    assert result["preference"] is None
    assert [call[1] for call in connection.calls] == [("L", "A", "P")]
    assert connection.last_parameters[4] == "77"


def test_explicit_source_accepts_json_already_decoded_by_oracle_driver():
    connection = FakeConnection(
        {
            ("L", "P", "77"): (
                1,
                "L",
                "P",
                "77",
                {"columns": ["status"]},
                "creator",
                "modifier",
                None,
                None,
            )
        }
    )

    result = resolve_audit_table_preference(
        connection,
        {"username": "ana", "profile_code": 77, "profile_role": "G"},
        "layout",
        source="profile",
    )

    assert result["preference"] == {"columns": ["status"]}
    assert result["updatedBy"] == "modifier"


def test_explicit_area_without_a_configured_profile_role_does_not_query_oracle():
    connection = FakeConnection()

    result = resolve_audit_table_preference(
        connection,
        {"username": "ana", "profile_code": 77, "profile_role": None},
        "layout",
        source="area",
    )

    assert result["source"] == "area"
    assert result["found"] is False
    assert connection.calls == []


def test_explicit_system_source_uses_the_frontend_default_without_oracle_call():
    connection = FakeConnection()

    result = resolve_audit_table_preference(
        connection,
        {"username": "ana"},
        "multi_sort",
        source="system",
    )

    assert result["source"] == "system"
    assert result["preference"] is None
    assert connection.calls == []


def test_billing_items_uses_its_own_context_and_only_user_scope():
    connection = FakeConnection(
        {
            ("A", "L", "U", "DANIEL"): row({"columnOrder": ["status"]}),
            ("B", "L", "U", "DANIEL"): row({"columnOrder": ["provider"]}),
        }
    )

    result = resolve_audit_table_preference(
        connection,
        {"username": "daniel", "profile_code": 77, "profile_role": "E"},
        "layout",
        context="billing_items",
    )

    assert result["source"] == "user"
    assert result["preference"] == {"columnOrder": ["provider"]}
    assert connection.last_parameters[1] == "B"
    assert connection.last_parameters[2] == "AUTO"


@pytest.mark.parametrize("context", ["billing_items", "account_details"])
def test_context_restrictions_are_enforced_by_oracle_package(context):
    session = {"username": "daniel", "profile_code": 77, "profile_role": "E"}

    with pytest.raises(ValueError, match="somente por usuário"):
        save_audit_table_preference(
            FakeConnection(), session, "layout", "profile", {}, context=context
        )
    with pytest.raises(ValueError, match="somente preferência do tipo layout"):
        resolve_audit_table_preference(
            FakeConnection(), session, "multi_sort", context=context
        )
    with pytest.raises(ValueError, match="somente por usuário"):
        resolve_audit_table_preference(
            FakeConnection(), session, "layout", source="profile", context=context
        )
    with pytest.raises(ValueError, match="somente por usuário"):
        delete_audit_table_preference(
            FakeConnection(), session, "layout", "profile", context=context
        )
    with pytest.raises(ValueError, match="somente preferência do tipo layout"):
        delete_audit_table_preference(
            FakeConnection(), session, "multi_sort", "user", context=context
        )


def test_billing_items_reset_delete_is_idempotent_and_does_not_fallback():
    connection = FakeConnection()

    result = delete_audit_table_preference(
        connection,
        {"username": "daniel", "profile_code": 77, "profile_role": "E"},
        "layout",
        "user",
        context="billing_items",
        ignore_missing=True,
    )

    assert result["removed"] is False
    assert result["nextPreference"]["source"] == "system"
    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert connection.last_parameters[3] == "B"


@pytest.mark.parametrize(
    ("target_scope", "role", "scope_code", "scope_key"),
    [
        ("user", "E", "U", "DANIEL"),
        ("profile", "E", "P", "77"),
        ("area", "E", "A", "E"),
    ],
)
def test_save_uses_session_identity_and_explicit_destination(
    target_scope, role, scope_code, scope_key
):
    connection = FakeConnection(sequence=95)
    preference = {"columns": ["auditNumber"], "label": "Ação médica"}

    result = resolve_save(connection, target_scope, role, preference)

    assert result == {
        "preferenceSequence": 95,
        "preferenceType": "layout",
        "targetScope": target_scope,
        "scopeKey": scope_key,
        "preference": preference,
        "updatedBy": "daniel",
    }
    assert connection.calls[0][1] == ("L", scope_code, scope_key)
    assert connection.last_parameters[3].getvalue() == (
        '{"columns":["auditNumber"],"label":"Ação médica"}'
    )
    assert connection.last_parameters[4] == "daniel"
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert connection.cursors[0].closed is True


def resolve_save(connection, target_scope, role, preference):
    return save_audit_table_preference(
        connection,
        {"username": "daniel", "profile_code": 77, "profile_role": role},
        "layout",
        target_scope,
        preference,
    )


def test_save_rolls_back_oracle_failure_and_closes_cursor():
    connection = FakeConnection(
        error=oracledb.DatabaseError("ORA-00942: missing table")
    )

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        save_audit_table_preference(
            connection,
            {"username": "daniel", "profile_code": 77, "profile_role": "E"},
            "layout",
            "user",
            {"columns": []},
        )

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursors[0].closed is True


def test_save_requires_the_session_profile_for_profile_destination():
    connection = FakeConnection()
    with pytest.raises(LookupError, match="Não há perfil ativo"):
        save_audit_table_preference(
            connection,
            {"username": "daniel", "profile_code": None, "profile_role": "E"},
            "layout",
            "profile",
            {"columns": []},
        )

    assert connection.calls == []


@pytest.mark.parametrize(
    ("target_scope", "scope_code", "scope_key", "role"),
    [
        ("profile", "P", "77", "E"),
        ("area", "A", "E", "E"),
    ],
)
def test_repeated_save_overwrites_the_same_shared_scope(
    target_scope, scope_code, scope_key, role
):
    connection = FakeConnection(sequence=103)
    first_preference = {"columns": ["auditNumber"]}
    replacement_preference = {"columns": ["auditNumber", "status"]}

    first_result = save_audit_table_preference(
        connection,
        {"username": "ana", "profile_code": 77, "profile_role": role},
        "layout",
        target_scope,
        first_preference,
    )
    replacement_result = save_audit_table_preference(
        connection,
        {"username": "beatriz", "profile_code": 77, "profile_role": role},
        "layout",
        target_scope,
        replacement_preference,
    )

    assert (
        first_result["preferenceSequence"] == replacement_result["preferenceSequence"]
    )
    assert replacement_result["preference"] == replacement_preference
    assert replacement_result["updatedBy"] == "beatriz"
    assert connection.save_requests == [
        (
            "L",
            scope_code,
            scope_key,
            '{"columns":["auditNumber"]}',
            "ana",
        ),
        (
            "L",
            scope_code,
            scope_key,
            '{"columns":["auditNumber","status"]}',
            "beatriz",
        ),
    ]
    assert connection.commits == 2
    assert connection.rollbacks == 0


def test_delete_removes_only_selected_scope_and_resolves_next_preference():
    connection = FakeConnection(
        {
            ("L", "U", "DANIEL"): row({"columns": ["user-layout"]}),
            ("L", "P", "77"): row(
                {"columns": ["profile-layout"]}, scope="P", scope_key="77"
            ),
            ("O", "U", "DANIEL"): row({"criteria": ["user-sort"]}),
        }
    )

    result = delete_audit_table_preference(
        connection,
        {"username": "daniel", "profile_code": 77, "profile_role": "E"},
        "layout",
        "user",
    )

    assert result["removed"] is True
    assert result["deletedScope"] == "user"
    assert result["preferenceType"] == "layout"
    assert result["nextPreference"]["source"] == "profile"
    assert result["nextPreference"]["preference"] == {"columns": ["profile-layout"]}
    assert ("L", "U", "DANIEL") not in connection.rows
    assert ("L", "P", "77") in connection.rows
    assert ("O", "U", "DANIEL") in connection.rows
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert connection.cursors[0].closed is True
    assert all(cursor.closed for cursor in connection.cursors)


def test_delete_missing_configuration_rolls_back_and_raises_not_found():
    connection = FakeConnection(
        {("L", "P", "77"): row({"columns": ["profile-layout"]})}
    )

    with pytest.raises(PreferenceNotFoundError, match="não encontrada"):
        delete_audit_table_preference(
            connection,
            {"username": "daniel", "profile_code": 77, "profile_role": "E"},
            "layout",
            "user",
        )

    assert ("L", "P", "77") in connection.rows
    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursors[0].closed is True


def test_delete_rolls_back_unexpected_oracle_failure():
    connection = FakeConnection(
        error=oracledb.DatabaseError("ORA-00942: missing table")
    )

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        delete_audit_table_preference(
            connection,
            {"username": "daniel", "profile_code": 77, "profile_role": "E"},
            "layout",
            "user",
        )

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursors[0].closed is True


def test_delete_does_not_accept_system_default_as_a_destination():
    connection = FakeConnection()

    with pytest.raises(ValueError, match="Destino inválido"):
        delete_audit_table_preference(
            connection,
            {"username": "daniel", "profile_code": 77, "profile_role": "E"},
            "layout",
            "system",
        )

    assert connection.calls == []


@pytest.mark.parametrize(
    ("preference_type", "source", "message"),
    [
        ("unknown", "auto", "Tipo de preferência"),
        ("layout", "department", "Origem inválida"),
    ],
)
def test_invalid_preference_type_or_source_is_rejected(
    preference_type, source, message
):
    with pytest.raises(ValueError, match=message):
        resolve_audit_table_preference(
            FakeConnection(), {"username": "ana"}, preference_type, source
        )
