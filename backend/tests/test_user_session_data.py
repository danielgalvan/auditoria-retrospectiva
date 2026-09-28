from app.services import user_session_data


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def test_user_session_data_closes_each_database_connection(monkeypatch):
    establishment_connection = FakeConnection()
    profile_connection = FakeConnection()
    profile_code_connection = FakeConnection()
    connections = iter([establishment_connection, profile_connection, profile_code_connection])
    monkeypatch.setattr(
        user_session_data, "get_connection", lambda _: next(connections)
    )
    monkeypatch.setattr(user_session_data, "get_user_establishment", lambda *_: 12)
    monkeypatch.setattr(
        user_session_data, "get_establishment_name", lambda *_: "Estabelecimento"
    )
    monkeypatch.setattr(user_session_data, "get_user_profile_name", lambda *_: "Perfil")
    monkeypatch.setattr(user_session_data, "get_user_profile_code", lambda *_: 42)

    assert user_session_data.get_user_establishment_from_database(
        "OPS_Projetos", "t3590"
    ) == (
        12,
        "Estabelecimento",
    )
    assert (
        user_session_data.get_user_profile_from_database("OPS_Projetos", "t3590")
        == "Perfil"
    )
    assert user_session_data.get_user_profile_code_from_database(
        "OPS_Projetos", "t3590"
    ) == 42
    assert establishment_connection.closed is True
    assert profile_connection.closed is True
    assert profile_code_connection.closed is True
