from app.services.auth.session import user_session_data


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def test_user_session_data_closes_each_database_connection(monkeypatch):
    establishment_connection = FakeConnection()
    profile_connection = FakeConnection()
    connections = iter([establishment_connection, profile_connection])
    monkeypatch.setattr(
        user_session_data, "get_connection", lambda _: next(connections)
    )
    monkeypatch.setattr(user_session_data, "get_user_establishment", lambda *_: 12)
    monkeypatch.setattr(
        user_session_data, "get_establishment_name", lambda *_: "Estabelecimento"
    )
    resolved = {}
    monkeypatch.setattr(
        user_session_data,
        "resolve_profile_for_login",
        lambda connection, username: resolved.update(
            connection=connection, username=username
        )
        or (42, "Perfil restaurado"),
    )
    monkeypatch.setattr(
        user_session_data,
        "get_available_profiles",
        lambda *_: [{"profileCode": 42, "description": "Perfil restaurado", "role": "E"}],
    )

    assert user_session_data.get_user_establishment_from_database(
        "OPS_Projetos", "t3590"
    ) == (12, "Estabelecimento")
    assert user_session_data.get_user_profile_for_login_from_database(
        "OPS_Projetos", "t3590"
    ) == (42, "Perfil restaurado", "E")
    assert resolved == {"connection": profile_connection, "username": "t3590"}
    assert establishment_connection.closed is True
    assert profile_connection.closed is True


def test_login_uses_another_configured_profile_when_the_last_one_is_unavailable(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "resolve_profile_for_login",
        lambda *_: (99, "Perfil removido"),
    )
    monkeypatch.setattr(
        user_session_data,
        "get_available_profiles",
        lambda *_: [
            {"profileCode": 42, "description": "Perfil elegível", "role": "M"}
        ],
    )

    assert user_session_data.get_user_profile_for_login_from_database(
        "OPS_Projetos", "t3590"
    ) == (42, "Perfil elegível", "M")
    assert connection.closed is True


def test_role_assignment_bootstrap_opens_access_when_neither_catalog_has_management(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: [{"username": "t3590", "eligible": True, "role": "E"}],
    )
    monkeypatch.setattr(
        user_session_data,
        "get_profile_catalog_access",
        lambda *_: {"bootstrapMode": True, "canManage": True},
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "T3590", 10
    ) == (True, True, "G")
    assert connection.closed is True


def test_role_assignment_bootstrap_detects_management_in_user_catalog(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_profile_catalog_access",
        lambda *_: {"bootstrapMode": False, "canManage": True},
    )
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: (_ for _ in ()).throw(AssertionError("Sem bootstrap não lista usuários")),
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "t3590", 10
    ) == (False, False, None)
    assert connection.closed is True


def test_role_assignment_bootstrap_detects_management_in_profile_catalog(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_profile_catalog_access",
        lambda *_: {"bootstrapMode": False, "canManage": False},
    )
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: (_ for _ in ()).throw(AssertionError("Sem bootstrap não lista usuários")),
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "t3590", 10
    ) == (False, False, None)
    assert connection.closed is True


def test_role_assignment_bootstrap_ignores_ineligible_user_records_for_eligible_login(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: [
            {"username": "t3590", "eligible": True, "role": None},
            {"username": "inactive", "eligible": False, "role": "G"},
        ],
    )
    monkeypatch.setattr(
        user_session_data,
        "get_profile_catalog_access",
        lambda *_: {"bootstrapMode": True, "canManage": True},
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "t3590", 10
    ) == (True, True, "G")
    assert connection.closed is True
