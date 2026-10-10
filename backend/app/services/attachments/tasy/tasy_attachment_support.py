"""Validação e conversão de conteúdo e payloads de anexos do Tasy."""

import base64
import binascii
import gzip
import io
import json
import re
import zlib
from email.message import Message
from typing import Any
from urllib.parse import urlsplit

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import BASE64_PATTERN, MAX_RESPONSE_BYTES


def _supported_file(data: bytes) -> tuple[bytes, str] | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return data, "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return data, "image/jpeg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return data, "image/gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return data, "image/webp"
    if data.startswith(b"%PDF-"):
        return data, "application/pdf"
    if data.startswith(b"PK\x03\x04"):
        return data, "application/octet-stream"
    return None


def _decode_candidate(candidate: str) -> bytes | None:
    value = candidate.strip()
    if value.startswith("data:") and "," in value:
        value = value.split(",", 1)[1]
    value = re.sub(r"\s+", "", value)
    if not value:
        return None
    value += "=" * (-len(value) % 4)
    try:
        return base64.b64decode(value.replace("-", "+").replace("_", "/"), validate=True)
    except (ValueError, binascii.Error):
        return None


def _find_file_data(value: Any, depth: int = 0) -> tuple[bytes, str] | None:
    if depth > 12:
        return None
    if isinstance(value, dict):
        for nested in value.values():
            result = _find_file_data(nested, depth + 1)
            if result:
                return result
    elif isinstance(value, list):
        for nested in value:
            result = _find_file_data(nested, depth + 1)
            if result:
                return result
    elif isinstance(value, str):
        candidates = [value]
        try:
            nested_json = json.loads(value)
        except (json.JSONDecodeError, TypeError):
            nested_json = None
        if isinstance(nested_json, (dict, list)):
            result = _find_file_data(nested_json, depth + 1)
            if result:
                return result
        candidates.extend(BASE64_PATTERN.findall(value))
        for candidate in candidates:
            raw_data = _decode_candidate(candidate)
            if raw_data is None:
                continue
            result = _supported_file(raw_data)
            if result:
                return result
    return None


def _validate_storage_path(storage_path: str) -> None:
    parsed = urlsplit(storage_path)
    if (
        parsed.scheme != "tasy-storage"
        or not parsed.netloc
        or "\r" in storage_path
        or "\n" in storage_path
    ):
        raise HTTPException(status_code=422, detail="Localização do anexo inválida.")


def _read_download_body(response: Any) -> bytes:
    content_length = response.headers.get("Content-Length")
    try:
        declared_length = int(content_length) if content_length else 0
    except ValueError:
        declared_length = 0
    if declared_length > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")

    body = response.read(MAX_RESPONSE_BYTES + 1)
    if len(body) > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")

    content_encoding = response.headers.get("Content-Encoding", "").lower().strip()
    if content_encoding in {"gzip", "x-gzip"}:
        try:
            with gzip.GzipFile(fileobj=io.BytesIO(body)) as compressed_response:
                body = compressed_response.read(MAX_RESPONSE_BYTES + 1)
        except (OSError, EOFError, zlib.error) as error:
            raise HTTPException(
                status_code=502,
                detail="O Tasy retornou um arquivo de download inválido.",
            ) from error
    elif content_encoding not in {"", "identity"}:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou uma codificação de arquivo não suportada.",
        )

    if len(body) > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=413, detail="O anexo excede o tamanho permitido.")
    return body


def _sanitize_file_name(file_name: str, fallback: str) -> str:
    sanitized = str(file_name or fallback).replace("\\", "/").rsplit("/", 1)[-1]
    sanitized = "".join(
        character for character in sanitized if character >= " " and character != "\x7f"
    )
    return sanitized.strip()[:255] or fallback


def _get_download_file_name(content_disposition: str, fallback: str) -> str:
    headers = Message()
    headers["Content-Disposition"] = content_disposition
    return _sanitize_file_name(headers.get_filename() or fallback, fallback)


def _find_schematic_attachment_record(
    value: Any, audit_number: int, attachment_sequence: int, depth: int = 0
) -> dict[str, Any] | None:
    if depth > 20:
        return None
    if isinstance(value, dict):
        sequence = value.get("NR_SEQUENCIA")
        analysis = value.get("NR_SEQ_ANALISE")
        if isinstance(sequence, dict):
            sequence = sequence.get("value")
        if isinstance(analysis, dict):
            analysis = analysis.get("value")
        try:
            matches_record = (
                int(sequence) == attachment_sequence and int(analysis) == audit_number
            )
        except (TypeError, ValueError):
            matches_record = False
        if matches_record:
            return value
        for nested in value.values():
            record = _find_schematic_attachment_record(
                nested, audit_number, attachment_sequence, depth + 1
            )
            if record:
                return record
    elif isinstance(value, list):
        for nested in value:
            record = _find_schematic_attachment_record(
                nested, audit_number, attachment_sequence, depth + 1
            )
            if record:
                return record
    return None


def _normalize_tasy_persist_value(value: Any) -> Any:
    if isinstance(value, list):
        return [_normalize_tasy_persist_value(item) for item in value]
    if not isinstance(value, dict):
        return value

    normalized = {
        key: _normalize_tasy_persist_value(item) for key, item in value.items()
    }
    if normalized.get("@class") == "java.time.Instant":
        if "tipo" in normalized and "type" not in normalized:
            normalized["type"] = normalized.pop("tipo")
        instant_value = normalized.get("value")
        if (
            isinstance(instant_value, str)
            and instant_value.endswith("Z")
            and "." not in instant_value.rsplit("Z", 1)[0]
        ):
            normalized["value"] = f"{instant_value[:-1]}.000Z"
    return normalized
