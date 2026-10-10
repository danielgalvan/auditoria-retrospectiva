from app.models.audit.history.audit_history_common import group_guides_by_provider, history_totals
from app.models.audit.history.audit_history_csv import build_history_csv
from app.models.audit.history.audit_history_pdf import build_history_pdf
from app.models.audit.history.audit_history_pdf_sections import build_guide_rows, build_provider_rows


def build_history() -> dict:
    return {
        "auditNumber": 1720,
        "generatedAt": "18/09/2026 10:00",
        "operator": "Unimed Curitiba",
        "auditor": "Daniel Galvan",
        "status": "Em auditoria",
        "guides": [
            {
                "number": "114",
                "provider": 'Hospital "Vita"',
                "issuedDate": "26/07/2026",
                "type": "Guia de SP/SADT",
                "originalValue": 173.29,
                "currentValue": 100.0,
                "discountValue": 73.29,
                "itemQuantity": 2,
                "status": "Em auditoria",
            },
            {
                "number": "115",
                "provider": 'Hospital "Vita"',
                "issuedDate": "27/07/2026",
                "type": "Guia de consulta",
                "originalValue": 25.0,
                "currentValue": 25.0,
                "discountValue": 0.0,
                "itemQuantity": 1,
                "status": "Liberada",
            },
        ],
    }


def test_history_helpers_calculate_totals_and_group_guides_by_provider():
    guides = build_history()["guides"]

    assert history_totals(guides) == {
        "original": 198.29,
        "current": 125.0,
        "discount": 73.29,
        "items": 3,
    }
    assert group_guides_by_provider(guides) == {'Hospital "Vita"': guides}


def test_build_history_csv_includes_totals_grouping_and_escapes_quotes():
    content = build_history_csv(build_history()).decode("utf-8")

    assert content.startswith("\ufeff")
    assert '"Hospital ""Vita"""' in content
    assert '"R$ 198,29";"R$ 125,00";"R$ 73,29";"2";"3"' in content
    assert '"TOTAL GERAL";"2";"R$ 198,29";"R$ 125,00";"R$ 73,29"' in content


def test_build_history_pdf_returns_a_valid_pdf_document():
    content = build_history_pdf(build_history())

    assert content.startswith(b"%PDF")


def test_history_pdf_sections_build_guide_and_provider_rows():
    history = build_history()

    assert build_guide_rows(history)[0][4:] == [
        "R$ 173,29",
        "R$ 100,00",
        "R$ 73,29",
        "2",
        "Em auditoria",
    ]
    assert build_provider_rows(history) == [
        ['Hospital "Vita"', "2", "R$ 198,29", "R$ 125,00", "R$ 73,29"]
    ]
