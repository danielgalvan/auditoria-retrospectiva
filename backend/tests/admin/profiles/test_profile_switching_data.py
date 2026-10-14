from app.services.admin.profiles import profile_switching_data
import oracledb
import pytest


class FakeOutput:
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
    def __init__(self, rows=None, resolved_profile=(None, None), callproc_error=None):
        self.rows = rows or []
        self.resolved_profile = resolved_profile
        self.callproc_error = callproc_error
        self.closed = False
        self.calls = []
        self.result_cursor = FakeResultCursor(self.rows)

    def var(self, *args, **_kwargs):
        return FakeOutput(self.result_cursor if args and args[0] == oracledb.CURSOR else None)

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.callproc_error:
            raise self.callproc_error
        if name.endswith("RESOLVER_PERFIL_LOGIN"):
            parameters[-2].value = self.resolved_profile[0]
            parameters[-1].value = self.resolved_profile[1]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_resolve_profile_for_login_returns_the_restored_profile(monkeypatch):
    cursor = FakeCursor(resolved_profile=(77, "  Auditoria Clínica  "))
    connection = FakeConnection(cursor)
    monkeypatch.setattr(profile_switching_data, "get_user_profile_code", lambda *_: 42)

    assert profile_switching_data.resolve_profile_for_login(connection, "u1") == (
        77,
        "Auditoria Clínica",
    )
    name, parameters = cursor.calls[0]
    assert name.endswith("RESOLVER_PERFIL_LOGIN")
    assert parameters[:2] == ["u1", 42]
    assert cursor.closed is True


def test_resolve_profile_for_login_uses_tasy_initial_profile_when_no_last_profile_exists(
    monkeypatch,
):
    cursor = FakeCursor(resolved_profile=(42, "Perfil Inicial"))
    monkeypatch.setattr(profile_switching_data, "get_user_profile_code", lambda *_: 42)

    assert profile_switching_data.resolve_profile_for_login(
        FakeConnection(cursor), "u1"
    ) == (42, "Perfil Inicial")


def test_get_available_profiles_maps_catalog_rows_and_closes_both_cursors(monkeypatch):
    cursor = FakeCursor(rows=[(10, "Gestores", "G", "Gestão"), (20, "Médicos", "M", "Médica")])
    connection = FakeConnection(cursor)
    monkeypatch.setattr(
        profile_switching_data,
        "get_interface_configurations",
        lambda _: {"roleAssignmentMode": "profile"},
    )

    assert profile_switching_data.get_available_profiles(connection, "u1") == [
        {
            "profileCode": 10,
            "description": "Gestores",
            "role": "G",
            "roleName": "Gestão",
        },
        {
            "profileCode": 20,
            "description": "Médicos",
            "role": "M",
            "roleName": "Médica",
        },
    ]
    assert cursor.calls[0][0].endswith("OBTER_PERFIS_USUARIO")
    assert cursor.calls[0][1][0] == "u1"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_get_available_profiles_does_not_read_configuration_when_user_role_is_disabled():
    cursor = FakeCursor(rows=[(10, "Gestores", "G", "Gestão")])
    connection = FakeConnection(cursor)

    profiles = profile_switching_data.get_available_profiles(
        connection, "u1", apply_user_role=False
    )

    assert profiles == [
        {
            "profileCode": 10,
            "description": "Gestores",
            "role": "G",
            "roleName": "Gestão",
        }
    ]
    assert cursor.calls[0][0].endswith("OBTER_PERFIS_USUARIO")
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_get_available_profiles_replaces_profile_roles_with_user_role_in_user_mode(monkeypatch):
    cursor = FakeCursor(rows=[(10, "Gestores", "G", "Gestão"), (20, "Médicos", "M", "Médica")])
    connection = FakeConnection(cursor)
    monkeypatch.setattr(
        profile_switching_data,
        "get_interface_configurations",
        lambda _: {"roleAssignmentMode": "user"},
    )
    monkeypatch.setattr(profile_switching_data, "get_user_auditor_role", lambda *_: "E")

    profiles = profile_switching_data.get_available_profiles(connection, "u1")

    assert [profile["role"] for profile in profiles] == ["E", "E"]
    assert [profile["roleName"] for profile in profiles] == ["Enfermagem", "Enfermagem"]


def test_save_last_profile_calls_package_and_closes_cursor():
    cursor = FakeCursor()

    profile_switching_data.save_last_profile(FakeConnection(cursor), "u1", 77)

    assert cursor.calls == [
        (
            "INTERFACE_PERFIL_SESSAO_PCK.SALVAR_ULTIMO_PERFIL",
            ["u1", 77],
        )
    ]
    assert cursor.closed is True


def test_save_last_profile_translates_oracle_profile_no_longer_available_error():
    cursor = FakeCursor(callproc_error=oracledb.DatabaseError("ORA-20051: perfil inválido"))

    with pytest.raises(LookupError, match="não está mais disponível"):
        profile_switching_data.save_last_profile(FakeConnection(cursor), "u1", 77)

    assert cursor.closed is True


def test_save_last_profile_propagates_unexpected_oracle_error():
    oracle_error = oracledb.DatabaseError("ORA-00942: tabela não existe")
    cursor = FakeCursor(callproc_error=oracle_error)

    with pytest.raises(oracledb.DatabaseError) as error:
        profile_switching_data.save_last_profile(FakeConnection(cursor), "u1", 77)

    assert error.value is oracle_error
    assert cursor.closed is True
