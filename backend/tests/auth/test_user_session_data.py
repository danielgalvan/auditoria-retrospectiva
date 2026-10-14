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
        lambda *_: [{"profileCode": 42, "role": "E"}],
    )

    assert user_session_data.get_user_establishment_from_database(
        "OPS_Projetos", "t3590"
    ) == (
        12,
        "Estabelecimento",
    )
    assert user_session_data.get_user_profile_for_login_from_database(
        "OPS_Projetos", "t3590"
    ) == (42, "Perfil restaurado", "E")
    assert resolved == {"connection": profile_connection, "username": "t3590"}
    assert establishment_connection.closed is True
    assert profile_connection.closed is True


def test_role_assignment_bootstrap_skips_user_catalog_in_profile_mode(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_interface_configurations",
        lambda _: {"roleAssignmentMode": "profile"},
    )
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não consulta usuários")),
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "t1", 10
    ) == (False, False, None)
    assert connection.closed is True


def test_role_assignment_bootstrap_detects_configured_user_roles(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_interface_configurations",
        lambda _: {"roleAssignmentMode": "user"},
    )
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: [{"eligible": True, "role": "G"}],
    )
    monkeypatch.setattr(
        user_session_data,
        "get_available_profiles",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            AssertionError("Não consulta papel por perfil")
        ),
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "t1", 10
    ) == (True, False, None)
    assert connection.closed is True


def test_role_assignment_bootstrap_uses_profile_gestao_only_when_no_user_role_exists(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_interface_configurations",
        lambda _: {"roleAssignmentMode": "user"},
    )
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: [
            {"eligible": True, "role": None},
            {"eligible": False, "role": "G"},
        ],
    )
    received = {}
    monkeypatch.setattr(
        user_session_data,
        "get_available_profiles",
        lambda _, username, **kwargs: received.update(
            username=username, kwargs=kwargs
        )
        or [{"profileCode": 10, "role": " G "}],
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "t1", 10
    ) == (True, True, "G")
    assert received == {"username": "t1", "kwargs": {"apply_user_role": False}}
    assert connection.closed is True


def test_role_assignment_bootstrap_has_no_fallback_for_non_management_profile(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(user_session_data, "get_connection", lambda _: connection)
    monkeypatch.setattr(
        user_session_data,
        "get_interface_configurations",
        lambda _: {"roleAssignmentMode": "user"},
    )
    monkeypatch.setattr(
        user_session_data,
        "get_user_auditor_catalog",
        lambda *_: [],
    )
    monkeypatch.setattr(
        user_session_data,
        "get_available_profiles",
        lambda *_args, **_kwargs: [{"profileCode": 10, "role": "E"}],
    )

    assert user_session_data.get_role_assignment_bootstrap_from_database(
        "OPS_Projetos", "t1", 10
    ) == (True, True, "E")
    assert connection.closed is True
