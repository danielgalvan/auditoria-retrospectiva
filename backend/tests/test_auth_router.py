from fastapi import Response

from app.routers import auth
from app.security import session as session_store


def test_login_stores_the_user_establishment_in_the_session(monkeypatch):
    session_store._sessions.clear()
    monkeypatch.setattr(
        auth, "request_oauth_token", lambda _: {"access_token": "token"}
    )
    monkeypatch.setattr(auth, "get_tasy_version", lambda _: "25.1")
    monkeypatch.setattr(
        auth,
        "get_user_establishment_from_database",
        lambda _, __: (12, "Estabelecimento de Teste"),
    )
    monkeypatch.setattr(
        auth,
        "get_user_profile_from_database",
        lambda _, __: "Perfil de Teste",
    )

    result = auth.login(
        auth.LoginPayload(
            username="t3590", password="senha", connection="OPS_Projetos"
        ),
        Response(),
    )

    assert result["establishment"] == 12
    assert result["establishment_name"] == "Estabelecimento de Teste"
    assert result["profile_name"] == "Perfil de Teste"
    assert next(iter(session_store._sessions.values()))["establishment"] == 12
    session_store._sessions.clear()
