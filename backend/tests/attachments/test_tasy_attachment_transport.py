import io
import json
from urllib.error import HTTPError, URLError

import pytest
from fastapi import HTTPException

from app.services.attachments.tasy import tasy_attachment_transport as transport


class FakeResponse:
    def __init__(self, body):
        self.body = body

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self, size=-1):
        return self.body[:size] if size >= 0 else self.body


def test_get_schematic_headers_requires_session_token_and_builds_headers():
    with pytest.raises(HTTPException) as error:
        transport._get_schematic_headers("OPS_Projetos", {})
    assert error.value.status_code == 401

    base_url, headers = transport._get_schematic_headers(
        "OPS_Projetos", {"token_data": {"access_token": "secret"}, "tasy_cookie_header": "JSESSIONID=x"}
    )
    assert base_url.endswith("/TasyAppServer")
    assert headers["Authorization"] == "BEARER secret"
    assert headers["Cookie"] == "JSESSIONID=x"
    assert headers["Origin"] == "https://tasyopsprojetos.unimedcuritiba.com.br"
    assert headers["Content-Type"] == "application/json;charset=UTF-8"


def test_get_tasy_error_detail_extracts_and_redacts_credentials():
    token = "eyJ" + "a" * 20 + "." + "b" * 20 + "." + "c" * 20
    error = HTTPError("https://tasy", 500, "failure", {}, io.BytesIO(
        json.dumps({"message": f"Falha Bearer {token}"}).encode()
    ))
    detail = transport._get_tasy_error_detail(error)
    assert detail.startswith("Falha")
    assert token not in detail
    assert "oculto" in detail


def test_post_tasy_json_posts_json_and_returns_response(monkeypatch):
    calls = []

    def fake_urlopen(request, timeout):
        calls.append((request, timeout))
        return FakeResponse(b'{"dados": {}}')

    monkeypatch.setattr(transport, "urlopen", fake_urlopen)
    body = transport._post_tasy_json("https://tasy/action", {"X-Test": "yes"}, {"a": 1})
    assert body == b'{"dados": {}}'
    request, timeout = calls[0]
    assert request.get_method() == "POST"
    assert json.loads(request.data) == {"a": 1}
    assert timeout == 30


@pytest.mark.parametrize("status,expected", [(401, 401), (403, 403), (404, 404), (500, 502)])
def test_post_tasy_json_maps_http_errors(monkeypatch, status, expected):
    def fake_urlopen(*_args, **_kwargs):
        raise HTTPError("https://tasy", status, "failure", {}, io.BytesIO(b'{"detail":"erro"}'))

    monkeypatch.setattr(transport, "urlopen", fake_urlopen)
    with pytest.raises(HTTPException) as error:
        transport._post_tasy_json("https://tasy", {}, {}, action="salvar")
    assert error.value.status_code == expected


def test_post_tasy_json_maps_network_errors(monkeypatch):
    monkeypatch.setattr(transport, "urlopen", lambda *_args, **_kwargs: (_ for _ in ()).throw(URLError("offline")))
    with pytest.raises(HTTPException) as error:
        transport._post_tasy_json("https://tasy", {}, {}, action="salvar")
    assert error.value.status_code == 502
    assert "salvar" in error.value.detail


def test_decode_tasy_json_validates_json_and_response_size(monkeypatch):
    assert transport._decode_tasy_json(b'{"ok": true}', "bad") == {"ok": True}
    with pytest.raises(HTTPException) as error:
        transport._decode_tasy_json(b"invalid", "payload inválido")
    assert error.value.status_code == 502
    monkeypatch.setattr(transport, "MAX_RESPONSE_BYTES", 2)
    with pytest.raises(HTTPException) as error:
        transport._decode_tasy_json(b"123", "grande")
    assert error.value.detail == "grande"


@pytest.mark.parametrize("body,expected", [
    (b"", ""),
    (b"upstream failure", "upstream failure"),
    (b'{"dados":[{"unexpected":1},{"descricao":"Falha interna"}]}', "Falha interna"),
    (b'{"dados":{},"message":"  ","nested":{"mensagem":"Sessao invalida"}}', "Sessao invalida"),
    (b"x" * 700, "x" * 500),
])
def test_error_detail_handles_nested_empty_and_non_json_responses(body, expected):
    error = HTTPError("https://tasy", 500, "failure", {}, io.BytesIO(body))
    assert transport._get_tasy_error_detail(error) == expected


def test_post_timeout_is_reported_as_upstream_failure(monkeypatch):
    def timeout(*_, **__):
        raise TimeoutError("Tasy timeout")
    monkeypatch.setattr(transport, "urlopen", timeout)
    with pytest.raises(HTTPException) as error:
        transport._post_tasy_json("https://tasy", {}, {}, action="salvar")
    assert error.value.status_code == 502
    assert "conectar ao Tasy" in error.value.detail
