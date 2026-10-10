"""Persistência Oracle dos eventos de auditoria estruturados.

O contexto de operação e a escrita transacional ficam neste módulo. A validação
e a proteção dos campos são mantidas em ``audit_event_sanitization``.
"""

from contextlib import contextmanager
from contextvars import ContextVar, Token
import logging
from collections.abc import Iterator, Mapping
from typing import Any, Literal
from uuid import UUID, uuid4

import oracledb

from app.database.connection import get_connection
from app.services.auth.session.application_environment import get_audit_environment
from app.services.observability.audit_event_sanitization import (
    _ACTION_RE,
    _CATEGORIES,
    _HTTP_METHODS,
    _OUTCOMES,
    _RESOURCE_TYPE_RE,
    _RESOURCE_ID_RE,
    _SOURCES,
    _USERNAME_RE,
    normalize_duration,
    normalize_endpoint,
    normalize_enum,
    optional_code,
    optional_nonnegative_integer,
    optional_positive_integer,
    sanitize_details,
    sanitize_error_summary,
)

AuditCategory = Literal["ACCESS", "CHANGE", "INTEGRATION", "ERROR", "PERFORMANCE"]
AuditOutcome = Literal["STARTED", "SUCCEEDED", "FAILED", "PARTIAL", "DENIED"]
AuditSource = Literal["FRONTEND", "BACKEND", "ORACLE", "TASY", "STORAGE"]

_LOGGER = logging.getLogger(__name__)
_OPERATION_ID: ContextVar[str | None] = ContextVar("audit_operation_id", default=None)


@contextmanager
def audit_operation() -> Iterator[str]:
    """Cria um UUID no backend e o compartilha entre eventos da operação atual."""
    token: Token[str | None] = _OPERATION_ID.set(str(uuid4()))
    try:
        yield _OPERATION_ID.get() or ""
    finally:
        _OPERATION_ID.reset(token)


def current_audit_operation_id() -> str | None:
    """Retorna o UUID do contexto atual, se ``audit_operation`` estiver ativo."""
    return _OPERATION_ID.get()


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
    """Grava evento usando conexão Oracle independente e não bloqueia a operação."""
    connection = None
    cursor = None
    try:
        if not connection_name or (
            session is not None and session.get("connection") != connection_name
        ):
            raise ValueError("Conexão não corresponde à sessão autenticada.")

        normalized_category = normalize_enum(category, _CATEGORIES, "category")
        normalized_outcome = normalize_enum(outcome, _OUTCOMES, "outcome")
        normalized_source = normalize_enum(source, _SOURCES, "source")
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
            normalized_method = normalize_enum(http_method, _HTTP_METHODS, "http_method")
        normalized_http_status = optional_nonnegative_integer(http_status, "http_status")
        if normalized_http_status is not None and not 100 <= normalized_http_status <= 599:
            raise ValueError("Código HTTP inválido.")
        normalized_duration = normalize_duration(duration_ms)
        normalized_result_count = optional_nonnegative_integer(result_count, "result_count")
        normalized_error_code = optional_code(error_code)
        normalized_error_stage = optional_code(error_stage, maximum=80)
        normalized_error_summary = sanitize_error_summary(error_summary)
        normalized_endpoint = normalize_endpoint(endpoint)

        actor_username = None
        if session:
            candidate_username = str(session.get("username") or "").strip()
            if candidate_username and _USERNAME_RE.fullmatch(candidate_username):
                actor_username = candidate_username

        detail_json = sanitize_details(details)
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
                optional_positive_integer(session.get("profile_code")) if session else None,
                optional_positive_integer(session.get("establishment")) if session else None,
                get_audit_environment(),
                normalized_source,
                normalized_resource_type,
                normalized_resource_id,
                normalized_method,
                normalized_endpoint,
                normalized_http_status,
                normalized_duration,
                normalized_result_count,
                normalized_error_code,
                normalized_error_stage,
                normalized_error_summary,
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
