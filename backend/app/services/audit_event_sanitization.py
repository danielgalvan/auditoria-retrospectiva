"""Validation and privacy filtering for structured audit-event fields."""

import json
import math
import re
from collections.abc import Mapping
from typing import Any

AuditCategory = str
AuditOutcome = str
AuditSource = str

_CATEGORIES = frozenset({"ACCESS", "CHANGE", "INTEGRATION", "ERROR", "PERFORMANCE"})
_OUTCOMES = frozenset({"STARTED", "SUCCEEDED", "FAILED", "PARTIAL", "DENIED"})
_SOURCES = frozenset({"FRONTEND", "BACKEND", "ORACLE", "TASY", "STORAGE"})
_HTTP_METHODS = frozenset({"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"})

_ACTION_RE = re.compile(r"^[a-z][a-z0-9_]{0,59}$")
_CODE_RE = re.compile(r"^[A-Za-z0-9_.:-]{1,100}$")
_FIELD_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_]{0,63}$")
_RESOURCE_TYPE_RE = re.compile(r"^[A-Z][A-Z0-9_]{0,39}$")
_RESOURCE_ID_RE = re.compile(r"^[A-Za-z0-9_.:-]{1,128}$")
_ENDPOINT_RE = re.compile(r"^/[A-Za-z0-9_./{}:-]{0,199}$")
_USERNAME_RE = re.compile(r"^[A-Za-z0-9_.@-]{1,100}$")
_DETAIL_VALUE_FIELDS = frozenset(
    {"previous_code", "new_code", "reason_code", "provider_code"}
)
_DETAIL_INTEGER_FIELDS = frozenset({"affected_count", "field_count"})
_DETAIL_FIELDS = (
    _DETAIL_VALUE_FIELDS
    | _DETAIL_INTEGER_FIELDS
    | {"changed_fields", "file_extension", "integration_system"}
)
_INTEGRATION_SYSTEMS = frozenset({"ORACLE", "TASY", "STORAGE"})
_MAX_DETAILS_LENGTH = 4000

_REDACTIONS = (
    re.compile(r"(?i)\bBearer\s+[^\s,;]+"),
    re.compile(r"(?i)(authorization|cookie|password|token|crsftoken)\s*[:=]\s*[^\s,;]+"),
    re.compile(r"(?i)(https?://[^\s?]+)\?[^\s]+"),
)


def normalize_enum(value: str, allowed: frozenset[str], field: str) -> str:
    normalized = str(value).strip().upper()
    if normalized not in allowed:
        raise ValueError(f"Valor inválido para {field}.")
    return normalized


def optional_code(value: Any, *, maximum: int = 100) -> str | None:
    if value is None:
        return None
    normalized = str(value).strip()
    if not normalized:
        return None
    if len(normalized) > maximum or not _CODE_RE.fullmatch(normalized):
        raise ValueError("Código de auditoria inválido.")
    return normalized


def optional_nonnegative_integer(value: Any, field: str) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError(f"{field} deve ser inteiro não negativo.")
    try:
        normalized = int(value)
    except (TypeError, ValueError) as error:
        raise ValueError(f"{field} deve ser inteiro não negativo.") from error
    if normalized < 0 or str(value).strip() != str(normalized):
        raise ValueError(f"{field} deve ser inteiro não negativo.")
    return normalized


def optional_positive_integer(value: Any) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Código de sessão inválido.")
    try:
        normalized = int(value)
    except (TypeError, ValueError):
        return None
    return normalized if normalized > 0 else None


def normalize_endpoint(endpoint: str | None) -> str | None:
    if not endpoint:
        return None
    path = endpoint.strip().split("?", 1)[0].split("#", 1)[0]
    if not path.startswith("/"):
        return None
    path = re.sub(
        r"(?i)(?<=/)(?:[0-9]+|[0-9a-f]{8}-[0-9a-f-]{27,})(?=/|$)",
        "{id}",
        path,
    )
    return path if len(path) <= 200 and _ENDPOINT_RE.fullmatch(path) else None


def sanitize_details(details: Mapping[str, Any] | None) -> str | None:
    if not details:
        return None
    unknown_fields = set(details) - _DETAIL_FIELDS
    if unknown_fields:
        raise ValueError("Detalhes contêm campos não permitidos.")

    sanitized: dict[str, Any] = {}
    for key, value in details.items():
        if key in _DETAIL_VALUE_FIELDS:
            normalized = optional_code(value)
            if normalized is not None:
                sanitized[key] = normalized
        elif key in _DETAIL_INTEGER_FIELDS:
            normalized = optional_nonnegative_integer(value, key)
            if normalized is not None:
                sanitized[key] = normalized
        elif key == "changed_fields":
            if not isinstance(value, (list, tuple)) or len(value) > 32:
                raise ValueError("changed_fields deve ser uma lista curta de nomes de campo.")
            fields = [str(item) for item in value]
            if any(not _FIELD_RE.fullmatch(item) for item in fields):
                raise ValueError("changed_fields contém um nome inválido.")
            sanitized[key] = sorted(set(fields))
        elif key == "file_extension":
            extension = str(value).strip().lower().lstrip(".")
            if not re.fullmatch(r"[a-z0-9]{1,10}", extension):
                raise ValueError("Extensão do arquivo inválida.")
            sanitized[key] = extension
        elif key == "integration_system":
            sanitized[key] = normalize_enum(
                str(value), _INTEGRATION_SYSTEMS, "integration_system"
            )

    serialized = json.dumps(sanitized, ensure_ascii=False, separators=(",", ":"))
    if len(serialized) > _MAX_DETAILS_LENGTH:
        raise ValueError("Detalhes do evento excedem o limite permitido.")
    return serialized


def sanitize_error_summary(value: str | None) -> str | None:
    if not value:
        return None
    raw_value = str(value)
    if not raw_value.strip():
        return None
    if any(character in raw_value for character in "{}[]\r\n"):
        return "Falha registrada; detalhes omitidos."
    normalized = " ".join(raw_value.split())
    for pattern in _REDACTIONS:
        normalized = pattern.sub("[REDACTED]", normalized)
    return normalized[:1000] or None


def normalize_duration(value: float | int | None) -> float | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Duração inválida.")
    normalized = float(value)
    if not math.isfinite(normalized) or normalized < 0 or normalized >= 1_000_000_000:
        raise ValueError("Duração inválida.")
    return round(normalized, 3)
