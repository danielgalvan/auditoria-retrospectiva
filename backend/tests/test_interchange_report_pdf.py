from app.models.interchange_report_pdf import build_interchange_report_pdf
from app.models.interchange_report_pdf_sections import (
    build_consideration_rows,
    build_detail_rows,
    build_utilization_rows,
)


def build_report() -> dict:
    return {
        "partialAccount": True,
        "patientName": "Aglaci Santos Bortoleto",
        "beneficiaryCode": "11",
        "requirementNumber": "REQ-295",
        "periodStart": "14/09/2026",
        "periodEnd": "15/09/2026",
        "admissionAt": "14/09/2026",
        "dischargeAt": "15/09/2026",
        "procedures": [
            {
                "code": "10101012",
                "description": "Consulta",
                "originCode": "TUSS",
                "performedAt": "14/09/2026",
            }
        ],
        "details": {
            "IE_PROCED_PRINC_AUT": "yes",
            "DT_PROCED_PRINC_AUT": "14/09/2026",
            "DS_PROCED_PRINC_AUT": "Autorizado",
            "DS_ACAO_AUDITORIA": "Análise concluída",
            "IE_ANTIBIOTICO": "no",
            "DS_ANTIBIOTICO": "-",
            "DS_ANTIBIOTICO_POSOLOGIA": "-",
            "NR_SEQ_GRUPO_MEMBRO_MED": "287",
        },
    }


def test_interchange_pdf_sections_build_the_expected_rows():
    details = build_report()["details"]

    assert build_detail_rows(details) == [
        [
            "Procedimento principal realizado foi autorizado?",
            "Sim",
            "14/09/2026",
            "Autorizado",
        ]
    ]
    assert build_consideration_rows(details) == [
        ["Ações de auditoria", "Análise concluída"]
    ]
    assert build_utilization_rows(details) == [["Antibióticos", "Não", "-", "-"]]


def test_build_interchange_report_pdf_returns_a_pdf_document():
    content = build_interchange_report_pdf(
        build_report(), 9885, 13470, "Diego Miranda dos Santos"
    )

    assert content.startswith(b"%PDF")
