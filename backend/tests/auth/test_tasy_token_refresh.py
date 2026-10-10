import base64
import json
import time
from urllib.error import HTTPError

import pytest
from fastapi import HTTPException

from app.services.auth.tasy import tasy_token_refresh as token_refresh


def encoded_token(expiration):
    payload = base64.urlsafe_b64encode(
        json.dumps({"iat": int(time.time()), "exp": expiration}).encode()
    ).decode().rstrip("=")
    return f"header.{payload}.signature"


class FakeHeaders:
    def __init__(self, cookies=(), headers=None):
        self.cookies = list(cookies)
        self.values = {key.lower(): value for key, value in (headers or {}).items()}

    def get_all(self, name, default=None):
        return self.cookies if name.lower() == "set-cookie" else default

    def get(self, name, default=None):
        return self.values.get(name.lower(), default)


class FakeResponse:
    def __init__(self, payload, cookies=(), headers=None):
        self.payload = json.dumps(payload).encode()
        self.headers = FakeHeaders(cookies, headers)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def read(self):
        return self.payload


def expired_session():
    return {
        "token_data": {
            "access_token": encoded_token(int(time.time()) - 10),
            "refresh_token": "old-refresh-token",
            "scope": "WTASY",
        },
        "tasy_cookie_header": (
            "JSESSIONID=jsession; Authorization=BEARER+old; "
            "crsftoken=old-csrf; TASY_STICKY=sticky"
        ),
    }


def test_refresh_posts_tasy_payload_and_rotates_tokens_and_cookies(monkeypatch):
    session = expired_session()
    session["tasy_cookie_header"] = session["tasy_cookie_header"].replace(
        "crsftoken=old-csrf; ", ""
    )
    session["tasy_xsrf_token"] = "old-csrf"
    old_access_token = session["token_data"]["access_token"]
    new_access_token = encoded_token(int(time.time()) + 600)
    captured = {}

    def fake_urlopen(request, timeout):
        captured["request"] = request
        captured["timeout"] = timeout
        return FakeResponse(
            {
                "access_token": new_access_token,
                "refresh_token": "new-refresh-token",
                "token_type": "BEARER",
                "expires_in": 10,
                "refresh_expires": 1440,
            },
            ["Authorization=BEARER+new; Path=/; HttpOnly; SameSite=Strict"],
            {"xsrf-token": "new-csrf"},
        )

    monkeypatch.setattr(token_refresh, "urlopen", fake_urlopen)

    assert token_refresh.refresh_tasy_session("OPS_Projetos", session) is True

    request = captured["request"]
    assert request.full_url.endswith("/resources/public/security/oauth/refresh")
    assert request.get_method() == "POST"
    assert request.get_header("Content-type") == "application/json;charset=UTF-8"
    assert request.get_header("Xsrf-token") == "old-csrf"
    assert request.get_header("Crsftoken") == "old-csrf"
    assert request.get_header("Feature-route") == "corplsap"
    assert f"Authorization=BEARER+{old_access_token}" in request.get_header("Cookie")
    assert "crsftoken=old-csrf" in request.get_header("Cookie")
    assert json.loads(request.data.decode()) == {
        "refreshToken": "old-refresh-token",
        "accessToken": old_access_token,
    }
    assert captured["timeout"] == 20
    assert session["token_data"]["access_token"] == new_access_token
    assert session["token_data"]["refresh_token"] == "new-refresh-token"
    assert session["token_data"]["scope"] == "WTASY"
    assert "JSESSIONID=jsession" in session["tasy_cookie_header"]
    assert "Authorization=BEARER+new" in session["tasy_cookie_header"]
    assert session["tasy_xsrf_token"] == "new-csrf"
    assert "crsftoken=new-csrf" in session["tasy_cookie_header"]
    assert "TASY_STICKY=sticky" in session["tasy_cookie_header"]


def test_refresh_unwraps_tasy_token_data_from_dados(monkeypatch):
    session = expired_session()
    new_access_token = encoded_token(int(time.time()) + 600)
    monkeypatch.setattr(
        token_refresh,
        "urlopen",
        lambda *_args, **_kwargs: FakeResponse(
            {
                "dados": {
                    "access_token": new_access_token,
                    "refresh_token": "wrapped-refresh-token",
                },
                "id": "request-id",
            }
        ),
    )

    assert token_refresh.refresh_tasy_session("OPS_Projetos", session, force=True)
    assert session["token_data"]["access_token"] == new_access_token
    assert session["token_data"]["refresh_token"] == "wrapped-refresh-token"


def test_refresh_unwraps_json_encoded_token_data_from_dados(monkeypatch):
    session = expired_session()
    new_access_token = encoded_token(int(time.time()) + 600)
    monkeypatch.setattr(
        token_refresh,
        "urlopen",
        lambda *_args, **_kwargs: FakeResponse(
            {
                "dados": json.dumps(
                    {
                        "access_token": new_access_token,
                        "refresh_token": "wrapped-refresh-token",
                    }
                ),
                "id": "request-id",
            }
        ),
    )

    assert token_refresh.refresh_tasy_session("OPS_Projetos", session, force=True)
    assert session["token_data"]["access_token"] == new_access_token
    assert session["token_data"]["refresh_token"] == "wrapped-refresh-token"


def test_next_refresh_uses_rotated_xsrf_header_and_authorization_cookie(monkeypatch):
    session = expired_session()
    old_access_token = session["token_data"]["access_token"]
    session["tasy_xsrf_token"] = "rotated-csrf"
    session["tasy_cookie_header"] = session["tasy_cookie_header"].replace(
        "Authorization=BEARER+old", "Authorization=BEARER+rotated"
    )
    captured = {}

    def fake_urlopen(request, timeout):
        captured["request"] = request
        return FakeResponse(
            {
                "access_token": encoded_token(int(time.time()) + 600),
                "refresh_token": "next-refresh-token",
            },
            ["Authorization=BEARER+newest; Path=/; HttpOnly"],
            {"xsrf-token": "next-csrf"},
        )

    monkeypatch.setattr(token_refresh, "urlopen", fake_urlopen)

    token_refresh._refresh_token_request("OPS_Projetos", session)

    request = captured["request"]
    assert request.get_header("Xsrf-token") == "rotated-csrf"
    assert request.get_header("Crsftoken") == "rotated-csrf"
    assert f"Authorization=BEARER+{old_access_token}" in request.get_header("Cookie")
    assert "crsftoken=rotated-csrf" in request.get_header("Cookie")
    assert session["tasy_xsrf_token"] == "next-csrf"
    assert "crsftoken=next-csrf" in session["tasy_cookie_header"]


def test_refresh_skips_a_valid_token_unless_forced(monkeypatch):
    session = expired_session()
    session["token_data"]["access_token"] = encoded_token(int(time.time()) + 600)
    calls = []
    monkeypatch.setattr(
        token_refresh,
        "_refresh_token_request",
        lambda *_: calls.append(True),
    )

    assert token_refresh.refresh_tasy_session("OPS_Projetos", session) is False
    assert calls == []

    assert token_refresh.refresh_tasy_session("OPS_Projetos", session, force=True) is True
    assert calls == [True]


def test_refresh_fails_cleanly_when_refresh_token_is_missing():
    session = expired_session()
    del session["token_data"]["refresh_token"]

    with pytest.raises(HTTPException) as error:
        token_refresh.refresh_tasy_session("OPS_Projetos", session)

    assert error.value.status_code == 401
    assert "credencial de renovação" in error.value.detail


def test_refresh_missing_access_token_returns_generic_error(monkeypatch):
    session = expired_session()
    monkeypatch.setattr(
        token_refresh,
        "urlopen",
        lambda *_args, **_kwargs: FakeResponse(
            {
                "dados": json.dumps(
                    [{"message": "secret-value", "type": "Schematic"}]
                ),
                "id": "request-id",
            }
        ),
    )

    with pytest.raises(HTTPException) as error:
        token_refresh._refresh_token_request("OPS_Projetos", session)

    assert error.value.status_code == 502
    assert error.value.detail == "O Tasy não retornou um novo token de acesso."
    assert "secret-value" not in error.value.detail


def test_refresh_maps_tasy_unauthorized_without_exposing_response(monkeypatch):
    session = expired_session()

    def reject(*_args, **_kwargs):
        raise HTTPError("https://tasy.invalid/refresh", 401, "expired", {}, None)

    monkeypatch.setattr(token_refresh, "urlopen", reject)

    with pytest.raises(HTTPException) as error:
        token_refresh.refresh_tasy_session("OPS_Projetos", session)

    assert error.value.status_code == 401
    assert "Entre novamente na aplicação" in error.value.detail
