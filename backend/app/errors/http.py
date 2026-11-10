"""Respostas HTTP seguras para falhas internas e exceções Oracle."""

import logging
import re
from collections.abc import Mapping
from typing import Any

from fastapi import HTTPException


_LOGGER = logging.getLogger(__name__)
_TECHNICAL_DETAIL = re.compile(
    r"ORA-(?!20\d{3}\b)\d{5}|PLS-\d{5}|TASY\.|CallStack|Traceback|SQLCODE|"
    r"(?:SELECT|INSERT|UPDATE|DELETE)\s+.+\s+FROM\s+",
    re.IGNORECASE | re.DOTALL,
)
_ORACLE_APPLICATION_ERROR = re.compile(r"\bORA-20\d{3}:\s*", re.IGNORECASE)
_SAFE_GENERIC_DETAIL = "Não foi possível concluir a operação. Atualize a tela e tente novamente."


def sanitize_http_error_detail(detail: Any) -> Any:
    """Oculta SQL, nomes de objetos e pilhas Oracle em mensagens HTTP."""
    if isinstance(detail, str):
        if _TECHNICAL_DETAIL.search(detail):
            _LOGGER.error("Detalhe técnico removido da resposta HTTP: %s", detail)
            return _SAFE_GENERIC_DETAIL
        if _ORACLE_APPLICATION_ERROR.search(detail):
            return (
                _ORACLE_APPLICATION_ERROR.sub("", detail).strip()
                or _SAFE_GENERIC_DETAIL
            )
        return detail
    if isinstance(detail, Mapping):
        return {
            key: sanitize_http_error_detail(value) for key, value in detail.items()
        }
    if isinstance(detail, list):
        return [sanitize_http_error_detail(value) for value in detail]
    if isinstance(detail, tuple):
        return tuple(sanitize_http_error_detail(value) for value in detail)
    return detail


def internal_http_error(
    error: Exception,
    *,
    detail: str,
    context: str,
    status_code: int = 502,
) -> HTTPException:
    """Registra o erro completo no backend e devolve apenas uma mensagem pública."""
    _LOGGER.error(
        "%s",
        context,
        exc_info=(type(error), error, error.__traceback__),
    )
    return HTTPException(status_code=status_code, detail=detail)
