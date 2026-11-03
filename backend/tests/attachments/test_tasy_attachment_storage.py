import base64
import io
import json
from urllib.error import HTTPError, URLError

import pytest
from fastapi import HTTPException

from app.services.attachments.tasy import tasy_attachment_storage as storage


class FakeResponse:
    def __init__(self, body, headers=None):
        self.body = body
        self.headers = headers or {}

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self, size=-1):
        return self.body[:size] if size >= 0 else self.body


def session():
    return {
        "token_data": {"access_token": "secret"},
        "tasy_cookie_header": "JSESSIONID=session",
    }


def test_upload_tasy_attachment_builds_multipart_and_returns_storage_path(monkeypatch):
    calls = []

    def fake_urlopen(request, timeout):
        calls.append((request, timeout))
        return FakeResponse(
            json.dumps(["tasy-storage://bucket/abc-arquivo.png?arquivo.png"]).encode()
        )

    monkeypatch.setattr(storage, "urlopen", fake_urlopen)
    path = storage._upload_tasy_attachment(
        "https://tasy/TasyAppServer",
        {"Authorization": "BEARER x", "Content-Type": "ignore"},
        'img".png',
        "image/png",
        b"png-bytes",
    )
    request, timeout = calls[0]
    assert path == "tasy-storage://bucket/abc-arquivo.png?arquivo.png"
    assert request.get_method() == "POST"
    assert "multipart/form-data; boundary=" in request.get_header("Content-type")
    assert b'filename="img\\".png"' in request.data
    assert b"png-bytes" in request.data
    assert timeout == 60


def test_upload_tasy_attachment_validates_response_and_maps_failures(monkeypatch):
    monkeypatch.setattr(storage, "urlopen", lambda *_a, **_k: FakeResponse(b"{}"))
    with pytest.raises(HTTPException) as error:
        storage._upload_tasy_attachment("https://tasy", {}, "x", "x/x", b"data")
    assert error.value.status_code == 502

    monkeypatch.setattr(
        storage, "urlopen", lambda *_a, **_k: FakeResponse(b'"https://example/file"')
    )
    with pytest.raises(HTTPException) as error:
        storage._upload_tasy_attachment("https://tasy", {}, "x", "x/x", b"data")
    assert error.value.status_code == 422

    def denied(*_args, **_kwargs):
        raise HTTPError("https://tasy", 401, "unauthorized", {}, io.BytesIO())

    monkeypatch.setattr(storage, "urlopen", denied)
    with pytest.raises(HTTPException) as error:
        storage._upload_tasy_attachment("https://tasy", {}, "x", "x/x", b"data")
    assert error.value.status_code == 401

    monkeypatch.setattr(
        storage, "urlopen", lambda *_a, **_k: (_ for _ in ()).throw(URLError("offline"))
    )
    with pytest.raises(HTTPException) as error:
        storage._upload_tasy_attachment("https://tasy", {}, "x", "x/x", b"data")
    assert error.value.status_code == 502


def test_upload_tasy_occurrence_attachment_uses_catalog_feature_code(monkeypatch):
    received = {}
    monkeypatch.setattr(
        storage,
        "_get_schematic_headers",
        lambda *_: ("https://tasy/TasyAppServer", {"feature-code": "1365"}),
    )
    monkeypatch.setattr(
        storage,
        "_upload_tasy_attachment",
        lambda *args: (
            received.update(upload_args=args) or "tasy-storage://bucket/file.pdf"
        ),
    )

    path = storage.upload_tasy_occurrence_attachment(
        "OPS_Projetos", session(), "file.pdf", "application/pdf", b"pdf"
    )

    assert path == "tasy-storage://bucket/file.pdf"
    assert received["upload_args"][1]["feature-code"] == "1306"
    assert received["upload_args"][2].startswith("file-")
    assert received["upload_args"][2].endswith(".pdf")
    assert len(received["upload_args"][2]) <= 32


def test_upload_tasy_occurrence_attachment_shortens_long_storage_name(monkeypatch):
    received = {}
    monkeypatch.setattr(
        storage,
        "_get_schematic_headers",
        lambda *_: ("https://tasy/TasyAppServer", {"feature-code": "1365"}),
    )
    monkeypatch.setattr(
        storage,
        "_upload_tasy_attachment",
        lambda *args: (
            received.update(upload_args=args) or "tasy-storage://bucket/file.pdf"
        ),
    )

    long_file_name = f"{'arquivo_' * 40}.pdf"
    storage.upload_tasy_occurrence_attachment(
        "OPS_Projetos", session(), long_file_name, "application/pdf", b"pdf"
    )

    storage_file_name = received["upload_args"][2]
    assert len(storage_file_name) == 32
    assert storage_file_name.endswith(".pdf")
    assert storage_file_name.startswith("arquivo_")


def test_download_tasy_attachment_returns_original_bytes_and_filename(monkeypatch):
    calls = []

    def fake_urlopen(request, timeout):
        calls.append(request)
        return FakeResponse(
            b"%PDF-file",
            {
                "Content-Type": "application/pdf; charset=binary",
                "Content-Disposition": 'attachment; filename="Plano.pdf"',
            },
        )

    monkeypatch.setattr(storage, "urlopen", fake_urlopen)
    content, file_name = storage.download_tasy_attachment(
        "OPS_Projetos", session(), "tasy-storage://bucket/file.pdf?file.pdf"
    )
    assert (content, file_name) == (b"%PDF-file", "Plano.pdf")
    assert (
        "resources/files?file=tasy-storage%3A%2F%2Fbucket%2Ffile.pdf%3Ffile.pdf"
        in calls[0].full_url
    )
    assert calls[0].get_header("Authorization") == "BEARER secret"
    assert calls[0].get_header("Cookie") == "JSESSIONID=session"


def test_delete_tasy_attachment_file_sends_delete_to_storage(monkeypatch):
    calls = []
    monkeypatch.setattr(storage, "refresh_tasy_session", lambda *_: None)

    def fake_urlopen(request, timeout):
        calls.append((request, timeout))
        return FakeResponse(b"")

    monkeypatch.setattr(storage, "urlopen", fake_urlopen)
    result = storage.delete_tasy_attachment_file(
        "OPS_Projetos", session(), "tasy-storage://bucket/file.pdf?file.pdf"
    )

    request, timeout = calls[0]
    assert result is True
    assert request.get_method() == "DELETE"
    assert request.full_url.endswith(
        "resources/files?file=tasy-storage%3A%2F%2Fbucket%2Ffile.pdf%3Ffile.pdf"
    )
    assert request.get_header("Authorization") == "BEARER secret"
    assert timeout == 30


def test_delete_tasy_attachment_file_treats_missing_file_as_already_removed(
    monkeypatch,
):
    monkeypatch.setattr(storage, "refresh_tasy_session", lambda *_: None)
    monkeypatch.setattr(
        storage,
        "urlopen",
        lambda *_a, **_k: (_ for _ in ()).throw(
            HTTPError("https://tasy", 404, "missing", {}, io.BytesIO())
        ),
    )

    assert (
        storage.delete_tasy_attachment_file(
            "OPS_Projetos", session(), "tasy-storage://bucket/file.pdf"
        )
        is False
    )


def test_download_tasy_attachment_requires_session_and_valid_content(monkeypatch):
    with pytest.raises(HTTPException) as error:
        storage.download_tasy_attachment(
            "OPS_Projetos", {}, "tasy-storage://bucket/a.pdf"
        )
    assert error.value.status_code == 401

    monkeypatch.setattr(
        storage,
        "urlopen",
        lambda *_a, **_k: FakeResponse(b"html", {"Content-Type": "text/html"}),
    )
    with pytest.raises(HTTPException) as error:
        storage.download_tasy_attachment(
            "OPS_Projetos", session(), "tasy-storage://bucket/a.pdf"
        )
    assert error.value.status_code == 502

    monkeypatch.setattr(
        storage,
        "urlopen",
        lambda *_a, **_k: FakeResponse(b"", {"Content-Type": "application/pdf"}),
    )
    with pytest.raises(HTTPException) as error:
        storage.download_tasy_attachment(
            "OPS_Projetos", session(), "tasy-storage://bucket/a.pdf"
        )
    assert error.value.status_code == 502


@pytest.mark.parametrize(
    "status,expected", [(401, 401), (403, 403), (404, 404), (500, 502)]
)
def test_download_tasy_attachment_maps_http_errors(monkeypatch, status, expected):
    def fail(*_args, **_kwargs):
        raise HTTPError("https://tasy", status, "failure", {}, io.BytesIO())

    monkeypatch.setattr(storage, "urlopen", fail)
    with pytest.raises(HTTPException) as error:
        storage.download_tasy_attachment(
            "OPS_Projetos", session(), "tasy-storage://bucket/a.pdf"
        )
    assert error.value.status_code == expected


def test_download_tasy_attachment_maps_network_error(monkeypatch):
    monkeypatch.setattr(
        storage, "urlopen", lambda *_a, **_k: (_ for _ in ()).throw(URLError("offline"))
    )
    with pytest.raises(HTTPException) as error:
        storage.download_tasy_attachment(
            "OPS_Projetos", session(), "tasy-storage://bucket/a.pdf"
        )
    assert error.value.status_code == 502


def test_get_tasy_attachment_converts_pdf_and_image_to_detected_content(monkeypatch):
    image = b"\x89PNG\r\n\x1a\n" + b"x" * 70
    encoded_image = base64.b64encode(image).decode()
    requests = []

    def fake_urlopen(request, timeout):
        requests.append(request)
        return FakeResponse(json.dumps({"resultado": encoded_image}).encode())

    monkeypatch.setattr(storage, "urlopen", fake_urlopen)
    path = "tasy-storage://bucket/file.png?file.png"
    assert storage.get_tasy_attachment("OPS_Projetos", session(), path) == (
        image,
        "image/png",
    )
    assert requests[0].full_url.endswith("WImagem/convertPathToBase64")
    assert json.loads(requests[0].data)[0]["valor"] == path
    assert storage.get_tasy_attachment(
        "OPS_Projetos", session(), "tasy-storage://bucket/file.pdf?file.pdf"
    ) == (image, "image/png")
    assert requests[1].full_url.endswith("WPDFViewer/convertPathToBase64")


def test_get_tasy_attachment_rejects_unsupported_files_missing_auth_and_bad_payload(
    monkeypatch,
):
    with pytest.raises(HTTPException) as error:
        storage.get_tasy_attachment(
            "OPS_Projetos", session(), "tasy-storage://bucket/file.docx"
        )
    assert error.value.status_code == 415
    with pytest.raises(HTTPException) as error:
        storage.get_tasy_attachment(
            "OPS_Projetos", {}, "tasy-storage://bucket/file.png"
        )
    assert error.value.status_code == 401

    monkeypatch.setattr(
        storage, "urlopen", lambda *_a, **_k: FakeResponse(b'"not a file"')
    )
    with pytest.raises(HTTPException) as error:
        storage.get_tasy_attachment(
            "OPS_Projetos", session(), "tasy-storage://bucket/file.png"
        )
    assert error.value.status_code == 502

    def fail(*_args, **_kwargs):
        raise HTTPError("https://tasy", 404, "missing", {}, io.BytesIO())

    monkeypatch.setattr(storage, "urlopen", fail)
    with pytest.raises(HTTPException) as error:
        storage.get_tasy_attachment(
            "OPS_Projetos", session(), "tasy-storage://bucket/file.png"
        )
    assert error.value.status_code == 404
