import base64
import json
from types import SimpleNamespace
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse

import pytest
from fastapi import HTTPException

from app.services.auth.tasy import tasy_oauth_client as oauth_client
from app.services.auth.tasy.tasy_oauth_client import (
    get_session_metadata,
    get_token_claims,
    get_tasy_version,
    request_oauth_token,
)


def test_token_claims_and_session_metadata_use_the_jwt_display_values():
    claims = {"name": "Daniel Galvan", "datasource": "OPS_Projetos"}
    encoded = base64.urlsafe_b64encode(json.dumps(claims).encode()).decode().rstrip("=")

    metadata = get_session_metadata(
        "OPS",
        "t3590",
        {"access_token": f"header.{encoded}.signature"},
    )

    assert get_token_claims("invalid") == {}
    assert metadata == {
        "display_name": "Daniel Galvan",
        "database": "OPS_Projetos",
        "tasy_version": "Versão indisponível",
    }


class FakeResponse:
    def __init__(self, body, headers=None):
        self.body = body
        self.headers = headers

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def read(self):
        return self.body


def oauth_payload(connection="OPS_Projetos"):
    return SimpleNamespace(
        connection=connection,
        username="t3590",
        password="secret",
        computerName="workstation",
        osUsername="daniel",
        scope="openid",
        timezone="America/Sao_Paulo",
        ipMachine="127.0.0.1",
    )


def test_request_oauth_token_posts_expected_payload_and_returns_json(monkeypatch):
    response_data = {"access_token": "signed-token", "token_type": "Bearer"}
    received = {}

    class Headers:
        def get_all(self, name, default=None):
            return ["Authorization=BEARER+signed-token; Path=/"] if name == "Set-Cookie" else default

        def get(self, name, default=None):
            return "initial-csrf" if name.lower() == "xsrf-token" else default

    def fake_urlopen(request, timeout):
        received["request"] = request
        received["timeout"] = timeout
        return FakeResponse(json.dumps(response_data).encode("utf-8"), Headers())

    monkeypatch.setattr(oauth_client, "urlopen", fake_urlopen)

    result = request_oauth_token(oauth_payload())

    request = received["request"]
    assert result == response_data
    assert result.session_cookie_header == "Authorization=BEARER+signed-token"
    assert result.session_xsrf_token == "initial-csrf"
    assert urlparse(request.full_url).path.endswith("/security/oauth")
    assert request.get_method() == "POST"
    assert request.get_header("Content-type") == "application/json"
    assert json.loads(request.data.decode("utf-8")) == {
        "username": "t3590",
        "password": "secret",
        "computerName": "workstation",
        "osUsername": "daniel",
        "scope": "openid",
        "timezone": "America/Sao_Paulo",
        "ipMachine": "127.0.0.1",
    }
    assert received["timeout"] == 20


def test_request_oauth_token_rejects_unknown_connection_without_http_call(monkeypatch):
    def unexpected_call(*_args, **_kwargs):
        raise AssertionError("urlopen não deveria ser chamado")

    monkeypatch.setattr(oauth_client, "urlopen", unexpected_call)

    with pytest.raises(HTTPException) as error:
        request_oauth_token(oauth_payload("OUTRA"))

    assert error.value.status_code == 400
    assert error.value.detail == "Conexão selecionada inválida."


@pytest.mark.parametrize(
    ("error_code", "expected_status"),
    [(400, 401), (401, 401), (403, 401), (500, 502)],
)
def test_request_oauth_token_maps_http_errors(monkeypatch, error_code, expected_status):
    def fail(*_args, **_kwargs):
        raise HTTPError("https://tasy.invalid/oauth", error_code, "failure", {}, None)

    monkeypatch.setattr(oauth_client, "urlopen", fail)

    with pytest.raises(HTTPException) as error:
        request_oauth_token(oauth_payload())

    assert error.value.status_code == expected_status
    assert error.value.detail == (
        "Usuário ou senha inválidos para a conexão selecionada."
        if expected_status == 401
        else "Não foi possível autenticar no Tasy."
    )


@pytest.mark.parametrize("failure", [URLError("offline"), TimeoutError("timeout")])
def test_request_oauth_token_maps_connection_errors(monkeypatch, failure):
    def fail(*_args, **_kwargs):
        raise failure

    monkeypatch.setattr(oauth_client, "urlopen", fail)

    with pytest.raises(HTTPException) as error:
        request_oauth_token(oauth_payload())

    assert error.value.status_code == 502
    assert error.value.detail == "Não foi possível conectar ao serviço de autenticação."


def test_get_tasy_version_returns_version_from_public_system_info(monkeypatch):
    received = {}

    def fake_urlopen(request, timeout):
        received["request"] = request
        received["timeout"] = timeout
        return FakeResponse(b'["25.1.0"]')

    monkeypatch.setattr(oauth_client, "urlopen", fake_urlopen)

    assert get_tasy_version("OPS_Projetos") == "25.1.0"
    assert received["request"].get_method() == "GET"
    assert received["timeout"] == 10


@pytest.mark.parametrize("connection", ["UNKNOWN", "OPS"])
def test_get_tasy_version_returns_fallback_for_unknown_or_invalid_response(
    monkeypatch, connection
):
    if connection == "OPS":
        monkeypatch.setattr(
            oauth_client,
            "urlopen",
            lambda *_args, **_kwargs: FakeResponse(b"not-json"),
        )

    assert get_tasy_version(connection) == "Versão indisponível"
