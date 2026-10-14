"""Regras para autorização baseada no papel efetivo da sessão."""


def has_management_role(session: dict) -> bool:
    """Valida o papel efetivo, resolvido por Perfil ou Usuário no login/troca."""
    return str(session.get("profile_role") or "").strip().upper() == "G"
