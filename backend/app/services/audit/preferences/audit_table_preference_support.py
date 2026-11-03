"""Erros e formatos de resposta compartilhados pelo serviço de preferências."""

from typing import Any

import oracledb


class PreferenceNotFoundError(LookupError):
    """Indica que não existe configuração no tipo e escopo solicitados."""


def _preference_result(
    source: str, scope_key: str, preference: dict[str, Any]
) -> dict[str, Any]:
    return {
        "source": source,
        "scopeKey": scope_key,
        "found": True,
        **preference,
    }


def _empty_result(source: str, scope_key: str | None = None) -> dict[str, Any]:
    return {
        "source": source,
        "scopeKey": scope_key,
        "found": False,
        "preference": None,
        "createdBy": None,
        "updatedBy": None,
        "createdAt": None,
        "updatedAt": None,
    }


def _raise_preference_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    invalid_input_codes = (
        "ORA-20091",
        "ORA-20092",
        "ORA-20093",
        "ORA-20094",
        "ORA-20095",
        "ORA-20098",
        "ORA-20101",
    )
    if "ORA-20099" in message:
        raise ValueError(
            "Este contexto aceita somente preferência do tipo layout."
        ) from error
    if "ORA-20100" in message:
        raise ValueError(
            "Este contexto aceita preferência somente por usuário."
        ) from error
    if any(code in message for code in invalid_input_codes):
        raise ValueError("A configuração ou o escopo informado é inválido.") from error
    if "ORA-20096" in message:
        raise RuntimeError(
            "Não foi possível salvar a configuração no escopo informado."
        ) from error
    if "ORA-20097" in message:
        raise PreferenceNotFoundError(
            "Configuração não encontrada no tipo e escopo selecionados."
        ) from error
    raise error
