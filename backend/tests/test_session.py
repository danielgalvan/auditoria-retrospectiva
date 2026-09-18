import time

import pytest
from fastapi import HTTPException, Response

from app.security import session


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
