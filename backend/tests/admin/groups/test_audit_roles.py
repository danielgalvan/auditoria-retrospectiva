from app.models.audit.audit_roles import AUDIT_ROLE_NAMES


def test_audit_role_labels_are_shared_across_backend_catalogs():
    assert AUDIT_ROLE_NAMES == {
        "G": "Gestão",
        "E": "Enfermagem",
        "M": "Médica",
        "V": "Visualização",
    }
