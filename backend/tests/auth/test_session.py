import time

import pytest
from fastapi import HTTPException, Request, Response

from app.security import session


def request_with_connection(connection):
    return Request(
        {
            "type": "http",
            "method": "GET",
            "path": "/",
            "headers": [],
            "query_string": f"connection={connection}".encode(),
        }
    )


def test_current_session_refreshes_the_idle_timeout_and_sets_cookie(monkeypatch):
    session._sessions.clear()
    monkeypatch.setattr(session.secrets, "token_urlsafe", lambda _: "session-id")
    monkeypatch.setattr(session.time, "time", lambda: 1000)
    session.create_session({"username": "t3590", "connection": "OPS_Projetos"})

    response = Response()
    current = session.get_current_session(response, "session-id")

    assert current["username"] == "t3590"
    assert current["expires_at"] > 1000
    assert "audit_session=session-id" in response.headers["set-cookie"]
    session._sessions.clear()


def test_expired_session_is_removed():
    session._sessions["expired"] = {
        "username": "t3590",
        "connection": "OPS_Projetos",
        "expires_at": time.time() - 1,
    }

    with pytest.raises(HTTPException, match="Sessão inválida ou expirada"):
        session.get_current_session(Response(), "expired")

    assert "expired" not in session._sessions


def test_missing_session_is_rejected():
    with pytest.raises(HTTPException) as error:
        session.get_current_session(Response(), None)

    assert error.value.status_code == 401


@pytest.mark.parametrize(
    ("configured", "expected"),
    [("300", 300), ("15", 60), ("not-a-number", session.DEFAULT_SESSION_IDLE_TIMEOUT_SECONDS)],
)
def test_idle_timeout_uses_configuration_clamp_and_fallback(
    monkeypatch, configured, expected
):
    monkeypatch.setenv("SESSION_IDLE_TIMEOUT_SECONDS", configured)

    assert session.get_session_idle_timeout_seconds() == expected


@pytest.mark.parametrize(("app_env", "secure"), [("production", True), ("development", False)])
def test_session_cookie_has_expected_security_attributes(monkeypatch, app_env, secure):
    monkeypatch.setenv("APP_ENV", app_env)
    response = Response()

    session.set_session_cookie(response, "session-id", 300)

    cookie = response.headers["set-cookie"].lower()
    assert "audit_session=session-id" in cookie
    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "max-age=300" in cookie
    assert ("; secure" in cookie) is secure


def test_authenticated_connection_accepts_the_session_connection():
    authenticated_session = {"connection": "OPS_Projetos", "username": "t3590"}

    result = session.require_authenticated_connection(
        request_with_connection("OPS_Projetos"), authenticated_session
    )

    assert result is authenticated_session


def test_authenticated_connection_rejects_a_different_connection():
    authenticated_session = {"connection": "OPS_Projetos", "username": "t3590"}

    with pytest.raises(HTTPException) as error:
        session.require_authenticated_connection(
            request_with_connection("OPS"), authenticated_session
        )

    assert error.value.status_code == 403
    assert error.value.detail == "A conexão não corresponde à sessão autenticada."
