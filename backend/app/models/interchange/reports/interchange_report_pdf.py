"""Orquestrador da geração do PDF do relatório de intercâmbio."""

from io import BytesIO

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from app.models.interchange.reports.interchange_report_pdf_sections import (
    append_detail_sections,
    append_summary_and_procedures,
)


def build_interchange_report_pdf(
    report: dict, audit_number: int, account_number: int, member_name: str | None = None
) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(
        output,
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
    )
    styles = getSampleStyleSheet()
    story = [
        Paragraph(
            f"Relatório de Intercâmbio - Auditoria nº {audit_number}", styles["Title"]
        ),
        Paragraph(f"Conta nº {account_number}", styles["Normal"]),
        Spacer(1, 5 * mm),
    ]
    append_summary_and_procedures(story, report, styles)
    append_detail_sections(story, report.get("details") or {}, member_name, styles)
    document.build(story)
    return output.getvalue()
