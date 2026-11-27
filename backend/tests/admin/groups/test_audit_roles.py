from app.models.audit.audit_roles import AUDIT_ROLE_NAMES, GROUP_AUDITOR_ROLE_NAMES


def test_audit_role_labels_are_shared_across_backend_catalogs():
    assert AUDIT_ROLE_NAMES == {
        "G": "Gestão",
        "E": "Enfermagem",
        "M": "Médica",
        "V": "Visualização",
    }


def test_second_consultation_role_is_available_only_for_group_auditors():
    assert GROUP_AUDITOR_ROLE_NAMES == {
        **AUDIT_ROLE_NAMES,
        "S": "Análise de Segunda Consulta",
    }
