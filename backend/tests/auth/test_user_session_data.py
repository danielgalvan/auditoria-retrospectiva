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
