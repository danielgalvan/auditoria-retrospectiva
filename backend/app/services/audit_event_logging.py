"""Serviço comum para persistir eventos de auditoria no Oracle.

Este fluxo é separado dos logs operacionais em memória de
``application_logs``. Só aceita metadados tipados e um conjunto restrito de
detalhes; texto livre de usuário, parâmetros de request e payloads não devem
ser enviados para esta trilha.
"""

from contextlib import contextmanager
from contextvars import ContextVar, Token
import json
import logging
import math
import os
import re
from collections.abc import Iterator, Mapping
from typing import Any, Literal
from uuid import UUID, uuid4

import oracledb

from app.database.connection import get_connection

AuditCategory = Literal["ACCESS", "CHANGE", "INTEGRATION", "ERROR", "PERFORMANCE"]
AuditOutcome = Literal["STARTED", "SUCCEEDED", "FAILED", "PARTIAL", "DENIED"]
AuditSource = Literal["FRONTEND", "BACKEND", "ORACLE", "TASY", "STORAGE"]

_LOGGER = logging.getLogger(__name__)
_OPERATION_ID: ContextVar[str | None] = ContextVar("audit_operation_id", default=None)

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
    re.compile(r"(?i)\b(authorization|cookie|password|token|crsftoken)\s*[:=]\s*[^\s,;]+"),
    re.compile(r"(?i)(https?://[^\s?]+)\?[^\s]+"),
)


@contextmanager
def audit_operation() -> Iterator[str]:
    """Cria um UUID no backend e o compartilha entre eventos da operação atual.

    Use como contexto em um fluxo que produza mais de um evento. O UUID não é
    lido de cabeçalho ou campo enviado pelo navegador.
    """
    token: Token[str | None] = _OPERATION_ID.set(str(uuid4()))
    try:
        yield _OPERATION_ID.get() or ""
    finally:
        _OPERATION_ID.reset(token)


def current_audit_operation_id() -> str | None:
    """Retorna o UUID do contexto atual, se ``audit_operation`` estiver ativo."""
    return _OPERATION_ID.get()


def _normalize_enum(value: str, allowed: frozenset[str], field: str) -> str:
    normalized = str(value).strip().upper()
    if normalized not in allowed:
        raise ValueError(f"Valor inválido para {field}.")
    return normalized


def _optional_code(value: Any, *, maximum: int = 100) -> str | None:
    if value is None:
        return None
    normalized = str(value).strip()
    if not normalized:
        return None
    if len(normalized) > maximum or not _CODE_RE.fullmatch(normalized):
        raise ValueError("Código de auditoria inválido.")
    return normalized


def _optional_nonnegative_integer(value: Any, field: str) -> int | None:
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


def _optional_positive_integer(value: Any) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Código de sessão inválido.")
    try:
        normalized = int(value)
    except (TypeError, ValueError):
        return None
    return normalized if normalized > 0 else None


def _normalize_endpoint(endpoint: str | None) -> str | None:
    if not endpoint:
        return None
    path = endpoint.strip().split("?", 1)[0].split("#", 1)[0]
    if not path.startswith("/"):
        return None
    # IDs numéricos e UUIDs concretos não devem se acumular no campo de rota;
    # o identificador do recurso fica em sua própria coluna.
    path = re.sub(
        r"(?i)(?<=/)(?:[0-9]+|[0-9a-f]{8}-[0-9a-f-]{27,})(?=/|$)",
        "{id}",
        path,
    )
    return path if len(path) <= 200 and _ENDPOINT_RE.fullmatch(path) else None


def _sanitize_details(details: Mapping[str, Any] | None) -> str | None:
    if not details:
        return None
    unknown_fields = set(details) - _DETAIL_FIELDS
    if unknown_fields:
        raise ValueError("Detalhes contêm campos não permitidos.")

    sanitized: dict[str, Any] = {}
    for key, value in details.items():
        if key in _DETAIL_VALUE_FIELDS:
            normalized = _optional_code(value)
            if normalized is not None:
                sanitized[key] = normalized
        elif key in _DETAIL_INTEGER_FIELDS:
            normalized = _optional_nonnegative_integer(value, key)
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
            sanitized[key] = _normalize_enum(
                str(value), _INTEGRATION_SYSTEMS, "integration_system"
            )

    serialized = json.dumps(sanitized, ensure_ascii=False, separators=(",", ":"))
    if len(serialized) > _MAX_DETAILS_LENGTH:
        raise ValueError("Detalhes do evento excedem o limite permitido.")
    return serialized


def _sanitize_error_summary(value: str | None) -> str | None:
    if not value:
        return None
    normalized = " ".join(str(value).split())
    for pattern in _REDACTIONS:
        normalized = pattern.sub("[REDACTED]", normalized)
    # Não aceitar texto com estrutura de payload, SQL ou linhas de log.
    if any(character in normalized for character in "{}[]\r\n"):
        return "Falha registrada; detalhes omitidos."
    return normalized[:1000] or None


def _normalize_duration(value: float | int | None) -> float | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Duração inválida.")
    normalized = float(value)
    if not math.isfinite(normalized) or normalized < 0 or normalized >= 1_000_000_000:
        raise ValueError("Duração inválida.")
    return round(normalized, 3)


def record_audit_event(
    connection_name: str,
    session: Mapping[str, Any] | None,
    *,
    category: AuditCategory,
    action: str,
    outcome: AuditOutcome,
    source: AuditSource = "BACKEND",
    resource_type: str | None = None,
    resource_id: str | int | None = None,
    http_method: str | None = None,
    endpoint: str | None = None,
    http_status: int | None = None,
    duration_ms: float | int | None = None,
    result_count: int | None = None,
    error_code: str | None = None,
    error_stage: str | None = None,
    error_summary: str | None = None,
    details: Mapping[str, Any] | None = None,
) -> int | None:
    """Persiste um evento tipado em conexão Oracle independente.

    Falha na escrita não interrompe a operação de negócio. A package Oracle não
    faz commit; esta função controla e confirma a transação curta do evento.
    Campos de ator/perfil/estabelecimento vêm apenas da sessão armazenada no
    backend, e os detalhes JSON aceitam somente chaves de uma allowlist.
    ``error_summary`` deve ser uma mensagem genérica fixa, nunca ``str(error)``.
    """
    connection = None
    cursor = None
    try:
        if not connection_name or (
            session is not None and session.get("connection") != connection_name
        ):
            raise ValueError("Conexão não corresponde à sessão autenticada.")

        normalized_category = _normalize_enum(category, _CATEGORIES, "category")
        normalized_outcome = _normalize_enum(outcome, _OUTCOMES, "outcome")
        normalized_source = _normalize_enum(source, _SOURCES, "source")
        normalized_action = action.strip()
        if not _ACTION_RE.fullmatch(normalized_action):
            raise ValueError("Ação de auditoria inválida.")

        operation_id = current_audit_operation_id() or str(uuid4())
        operation_id = str(UUID(operation_id))
        normalized_resource_type = None
        if resource_type:
            normalized_resource_type = resource_type.strip().upper()
            if not _RESOURCE_TYPE_RE.fullmatch(normalized_resource_type):
                raise ValueError("Tipo de recurso inválido.")
        normalized_resource_id = None
        if resource_id is not None:
            normalized_resource_id = str(resource_id).strip()
            if not _RESOURCE_ID_RE.fullmatch(normalized_resource_id):
                raise ValueError("Identificador de recurso inválido.")

        normalized_method = None
        if http_method:
            normalized_method = _normalize_enum(
                http_method, _HTTP_METHODS, "http_method"
            )
        normalized_http_status = _optional_nonnegative_integer(
            http_status, "http_status"
        )
        if normalized_http_status is not None and not 100 <= normalized_http_status <= 599:
            raise ValueError("Código HTTP inválido.")

        actor_username = None
        if session:
            candidate_username = str(session.get("username") or "").strip()
            if candidate_username and _USERNAME_RE.fullmatch(candidate_username):
                actor_username = candidate_username

        normalized_environment = os.getenv("APP_ENV", "development").strip().upper()
        if not re.fullmatch(r"[A-Z0-9_-]{1,40}", normalized_environment):
            normalized_environment = "DEVELOPMENT"
        detail_json = _sanitize_details(details)

        connection = get_connection(connection_name)
        cursor = connection.cursor()
        details_clob = cursor.var(oracledb.DB_TYPE_CLOB)
        details_clob.setvalue(0, detail_json)
        sequence_output = cursor.var(int)
        cursor.callproc(
            "INTERFACE_LOG_EVENTOS_PCK.REGISTRAR_EVENTO",
            [
                operation_id,
                normalized_category,
                normalized_action,
                normalized_outcome,
                actor_username,
                _optional_positive_integer(session.get("profile_code")) if session else None,
                _optional_positive_integer(session.get("establishment")) if session else None,
                normalized_environment,
                normalized_source,
                normalized_resource_type,
                normalized_resource_id,
                normalized_method,
                _normalize_endpoint(endpoint),
                normalized_http_status,
                _normalize_duration(duration_ms),
                _optional_nonnegative_integer(result_count, "result_count"),
                _optional_code(error_code),
                _optional_code(error_stage, maximum=80),
                _sanitize_error_summary(error_summary),
                details_clob,
                sequence_output,
            ],
        )
        connection.commit()
        sequence = sequence_output.getvalue()
        return int(sequence) if sequence is not None else None
    except Exception:
        if connection is not None:
            try:
                connection.rollback()
            except Exception:
                pass
        # Não anexar a exceção original: mensagens de drivers podem conter
        # valores ou detalhes do request. A trilha não pode derrubar a API.
        _LOGGER.warning("Falha ao persistir evento de auditoria Oracle.")
        return None
    finally:
        if cursor is not None:
            try:
                cursor.close()
            except Exception:
                pass
        if connection is not None:
            try:
                connection.close()
            except Exception:
                pass
