import base64
import gzip
import json
import pytest
from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_support import (
    _decode_candidate,
    _find_file_data,
    _find_schematic_attachment_record,
    _get_download_file_name,
    _normalize_tasy_persist_value,
    _read_download_body,
    _sanitize_file_name,
    _supported_file,
    _validate_storage_path,
)


class FakeResponse:
    def __init__(self, body, headers=None):
        self.body = body
        self.headers = headers or {}

    def read(self, size=-1):
        return self.body[:size] if size >= 0 else self.body


def test_supported_file_recognizes_preview_types_and_rejects_unknown_bytes():
    for content, media_type in [
        (b"\x89PNG\r\n\x1a\nimage", "image/png"),
        (b"\xff\xd8\xffimage", "image/jpeg"),
        (b"GIF89aimage", "image/gif"),
        (b"RIFFxxxxWEBPimage", "image/webp"),
        (b"%PDF-1.7", "application/pdf"),
        (b"PK\x03\x04data", "application/octet-stream"),
    ]:
        assert _supported_file(content) == (content, media_type)
    assert _supported_file(b"unknown") is None


def test_decode_candidate_and_find_file_data_handle_data_urls_and_nested_json():
    png = b"\x89PNG\r\n\x1a\n" + b"x" * 80
    encoded = base64.urlsafe_b64encode(png).decode().rstrip("=")
    assert _decode_candidate(f"data:image/png;base64,{encoded}") == png
    assert _decode_candidate("not base64!") is None
    assert _find_file_data({"body": json.dumps({"fileContent": encoded})}) == (png, "image/png")
    assert _find_file_data(["prefix " + encoded + " suffix"]) == (png, "image/png")
    assert _find_file_data({"deep": ["plain text"]}) is None


@pytest.mark.parametrize("path", [
    "https://example.com/file.png", "tasy-storage:///file.png", "file:///tmp/x",
    "tasy-storage://bucket/a\n.pdf",
])
def test_validate_storage_path_rejects_invalid_paths(path):
    with pytest.raises(HTTPException) as error:
        _validate_storage_path(path)
    assert error.value.status_code == 422


def test_validate_storage_path_accepts_tasy_storage_uri():
    _validate_storage_path("tasy-storage://bucket/file.png?file.png")


def test_read_download_body_handles_gzip_and_size_limit():
    content = b"%PDF-1.7 content"
    response = FakeResponse(gzip.compress(content), {"Content-Encoding": "gzip"})
    assert _read_download_body(response) == content

    with pytest.raises(HTTPException) as error:
        _read_download_body(FakeResponse(b"x", {"Content-Encoding": "br"}))
    assert error.value.status_code == 502

    with pytest.raises(HTTPException) as error:
        _read_download_body(FakeResponse(b"x", {"Content-Length": str(26 * 1024 * 1024)}))
    assert error.value.status_code == 413

    with pytest.raises(HTTPException) as error:
        _read_download_body(FakeResponse(b"x" * (25 * 1024 * 1024 + 1)))
    assert error.value.status_code == 413


def test_download_file_name_is_sanitized_and_supports_rfc_content_disposition():
    assert _sanitize_file_name(r"C:\temp\arquivo.pdf", "fallback") == "arquivo.pdf"
    assert _sanitize_file_name("\x00\x7f", "fallback") == "fallback"
    assert _get_download_file_name("attachment; filename=\"relatorio.pdf\"", "x") == "relatorio.pdf"
    assert _get_download_file_name("attachment; filename*=UTF-8''relat%C3%B3rio.pdf", "x") == "relatório.pdf"


def test_find_schematic_attachment_record_matches_analysis_and_sequence_recursively():
    record = {"NR_SEQUENCIA": {"value": "44"}, "NR_SEQ_ANALISE": 9885, "DS_ARQUIVO": None}
    assert _find_schematic_attachment_record({"rows": [record]}, 9885, 44) is record
    assert _find_schematic_attachment_record({"rows": [record]}, 9000, 44) is None
    assert _find_schematic_attachment_record({"rows": [record]}, 9885, 99) is None


def test_normalize_tasy_persist_value_normalizes_nested_instant_values():
    source = {
        "date": {"@class": "java.time.Instant", "tipo": "INSTANT", "value": "2026-10-05T03:00:00Z"},
        "nested": [{"count": 2}],
    }
    result = _normalize_tasy_persist_value(source)
    assert result["date"] == {
        "@class": "java.time.Instant", "type": "INSTANT", "value": "2026-10-05T03:00:00.000Z",
    }
    assert source["date"]["tipo"] == "INSTANT"
    assert _normalize_tasy_persist_value("unchanged") == "unchanged"
