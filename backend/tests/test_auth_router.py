from fastapi import Response
import pytest
from fastapi import HTTPException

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
        "get_user_profile_for_login_from_database",
        lambda _, __: (42, "Perfil de Teste", "G"),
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
    assert result["profile_code"] == 42
    assert result["profile_role"] == "G"
    assert next(iter(session_store._sessions.values()))["establishment"] == 12
    assert next(iter(session_store._sessions.values()))["profile_code"] == 42
    assert next(iter(session_store._sessions.values()))["profile_role"] == "G"
    session_store._sessions.clear()


def test_login_rejects_response_without_access_token(monkeypatch):
    monkeypatch.setattr(auth, "request_oauth_token", lambda _: {})
    monkeypatch.setattr(
        auth,
        "get_user_establishment_from_database",
        lambda *_: (_ for _ in ()).throw(AssertionError("Login deve parar")),
    )

    with pytest.raises(HTTPException) as error:
        auth.login(
            auth.LoginPayload(
                username="t3590", password="senha", connection="OPS_Projetos"
            ),
            Response(),
        )

    assert error.value.status_code == 502
    assert error.value.detail == "O serviço de autenticação não retornou um token válido."


def test_session_response_supplies_display_defaults():
    result = auth.session({"username": "t3590", "connection": "OPS_Projetos"})

    assert result == {
        "username": "t3590",
        "display_name": "t3590",
        "connection": "OPS_Projetos",
        "database": "OPS_Projetos",
        "tasy_version": "Versão indisponível",
        "establishment": 1,
        "establishment_name": "Estabelecimento não informado",
        "profile_name": "Perfil não informado",
        "profile_code": None,
        "profile_role": None,
    }


def test_logout_clears_session_and_sets_production_cookie_attributes(monkeypatch):
    session_store._sessions["logout-session"] = {"username": "t3590"}
    monkeypatch.setenv("APP_ENV", "production")
    response = Response()

    auth.logout(response, "logout-session")

    cookie = response.headers["set-cookie"].lower()
    assert "logout-session" not in session_store._sessions
    assert "audit_session=\"\"" in cookie
    assert "max-age=0" in cookie
    assert "; secure" in cookie
