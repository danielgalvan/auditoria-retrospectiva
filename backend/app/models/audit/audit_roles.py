"""Rótulos dos papéis de auditoria usados pela interface."""

AUDIT_ROLE_NAMES = {
    "G": "Gestão",
    "E": "Enfermagem",
    "M": "Médica",
    "V": "Visualização",
}

GROUP_AUDITOR_ROLE_NAMES = {
    **AUDIT_ROLE_NAMES,
    "S": "Análise de Segunda Consulta",
}
