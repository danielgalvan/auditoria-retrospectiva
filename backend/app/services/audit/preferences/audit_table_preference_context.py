"""Validação de tipos, contextos e escopos das preferências de tabela."""

PREFERENCE_TYPE_CODES = {"layout": "L", "multi_sort": "O"}
PREFERENCE_CONTEXT_CODES = {
    "audit_list": "A",
    "billing_items": "B",
    "account_details": "C",
}
PREFERENCE_SOURCE_CODES = {"user": "U", "profile": "P", "area": "A"}
PREFERENCE_SOURCE_ORDER = ("user", "profile", "area")
PREFERENCE_SOURCES = (*PREFERENCE_SOURCE_ORDER, "system")


def _preference_type_code(preference_type: str) -> str:
    normalized_type = str(preference_type).strip().lower()
    preference_code = PREFERENCE_TYPE_CODES.get(normalized_type)
    if preference_code is None:
        raise ValueError("Tipo de preferência inválido. Use 'layout' ou 'multi_sort'.")
    return preference_code


def _normalized_context(context: str) -> str:
    return str(context or "").strip().lower()


def _preference_context_code(context: str, preference_type: str) -> str:
    context_code = PREFERENCE_CONTEXT_CODES.get(context)
    if context_code is None:
        raise ValueError("Contexto inválido. Use audit_list, billing_items ou account_details.")
    normalized_type = str(preference_type or "").strip().lower()
    if context in {"billing_items", "account_details"} and normalized_type != "layout":
        if context == "billing_items":
            raise ValueError("Itens faturados aceitam somente preferência do tipo layout.")
        raise ValueError("Detalhes da conta aceitam somente preferência do tipo layout.")
    return context_code


def _normalized_source(source: str | None) -> str:
    normalized_source = str(source or "auto").strip().lower()
    if normalized_source != "auto" and normalized_source not in PREFERENCE_SOURCES:
        raise ValueError("Origem inválida. Use auto, user, profile, area ou system.")
    return normalized_source


def _normalized_scope(target_scope: str) -> str:
    normalized_scope = str(target_scope).strip().lower()
    if normalized_scope not in PREFERENCE_SOURCE_CODES:
        raise ValueError("Destino inválido. Use user, profile ou area.")
    return normalized_scope


def _validate_context_source(context: str, source: str) -> None:
    if context == "billing_items" and source in {"profile", "area"}:
        raise ValueError("Itens faturados aceitam preferência somente por usuário.")
    if context == "account_details" and source in {"profile", "area"}:
        raise ValueError("Detalhes da conta aceitam preferência somente por usuário.")


def _validate_context_scope(context: str, scope: str) -> None:
    if context == "billing_items" and scope != "user":
        raise ValueError("Itens faturados aceitam preferência somente por usuário.")
    if context == "account_details" and scope != "user":
        raise ValueError("Detalhes da conta aceitam preferência somente por usuário.")
