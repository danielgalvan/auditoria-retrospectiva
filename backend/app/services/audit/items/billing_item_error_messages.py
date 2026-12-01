"""Mensagens públicas seguras para falhas nas decisões de itens."""

import re


_TECHNICAL_DETAILS = re.compile(
    r"ORA-\d{5}|PLS-\d{5}|TASY\.|CallStack|Traceback|SQLCODE|"
    r"(?:SELECT|INSERT|UPDATE|DELETE)\s+.+\s+FROM\s+",
    re.IGNORECASE | re.DOTALL,
)
_GENERIC_FAILURE = "O Tasy não concluiu a decisão do item. Atualize a análise e tente novamente."


def public_billing_item_failure(error: Exception) -> str:
    """Preserva validações de domínio e oculta detalhes técnicos do Oracle."""
    message = str(error).strip()
    if not message or len(message) > 500 or _TECHNICAL_DETAILS.search(message):
        return _GENERIC_FAILURE
    return message
