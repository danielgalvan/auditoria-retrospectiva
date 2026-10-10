"""Orquestrador da geração do PDF de histórico da auditoria."""

from io import BytesIO

from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from app.models.audit.history.audit_history_common import history_totals
from app.models.audit.history.audit_history_pdf_sections import (
    append_guides_section,
    append_provider_section,
    append_summary_section,
)


def build_history_pdf(history: dict) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(
        output,
        pagesize=landscape(A4),
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
    )
    styles = getSampleStyleSheet()
    totals = history_totals(history["guides"])
    story = [
        Paragraph(
            f"Relatório da Análise - Auditoria nº {history['auditNumber']}",
            styles["Title"],
        ),
        Spacer(1, 5 * mm),
        Paragraph(
            f"Gerado em {history['generatedAt']} | {history['operator']} | {history['auditor']}",
            styles["Normal"],
        ),
        Spacer(1, 5 * mm),
    ]
    append_summary_section(story, history, totals, styles)
    append_guides_section(story, history, styles)
    append_provider_section(story, history, totals, styles)
    document.build(story)
    return output.getvalue()
