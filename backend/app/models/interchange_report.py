from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, SimpleDocTemplate, Spacer, Table, TableStyle, Paragraph


QUESTION_LABELS = {
    "IE_PROCED_PRINC_AUT": "Procedimento principal realizado foi autorizado?",
    "IE_ALT_PROCED_ATEND": "Houve mudança de procedimento durante o atendimento?",
    "IE_QUIMIO_DIFERENTE_UTIL": "Quimioterápico foi liberado diferente do utilizado?",
    "IE_ALT_CIRURGICO_ADIC_PROC": "Alterações de tratamento cirúrgico por adição de procedimento?",
    "IE_ALT_CIRURGICO_EXC_PROC": "Alterações de tratamento cirúrgico por exclusão de procedimento?",
    "IE_ALT_CIRURGICO_MOD_TEC": "Alterações de tratamento cirúrgico por modificação de técnica?",
    "IE_ALT_CIRURGICO_ADIC_OPME": "Alterações de tratamento cirúrgico por adição de OPME?",
    "IE_ALT_CIRURGICO_EXC_OPME": "Alterações de tratamento cirúrgico por exclusão de OPME?",
}

UTILIZATION_LABELS = {
    "IE_ANTIBIOTICO": "Antibióticos", "IE_ANTIFUNGICO": "Antifúngicos",
    "IE_IMUNOBIOLOGICO": "Imunobiológicos", "IE_SANGUE": "Sangue e derivados",
    "IE_OPME_PROC": "OPME", "IE_NUTRICAO_PROC": "Nutrição",
    "IE_TERAPIA_RENAL": "Terapia renal substitutiva", "IE_CURATIVO_ESPEC": "Curativos especiais",
    "IE_GASOTERAPIA": "Gasoterapia", "IE_ANATOMOPATOLOGICO": "Anatomopatológico",
    "IE_OXIGENIO_HIPER": "O2 hiperbárico",
}


def build_interchange_report_pdf(report: dict, audit_number: int, account_number: int, member_name: str | None = None) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(output, pagesize=A4, leftMargin=14 * mm, rightMargin=14 * mm,
                                 topMargin=14 * mm, bottomMargin=14 * mm)
    styles = getSampleStyleSheet()
    story = [Paragraph(f"Relatório de Intercâmbio - Auditoria nº {audit_number}", styles["Title"]),
             Paragraph(f"Conta nº {account_number}", styles["Normal"]), Spacer(1, 5 * mm)]
    fields = [
        ("Conta parcial", "Sim" if report.get("partialAccount") else "Não"),
        ("Paciente", report.get("patientName") or "-"),
        ("Cód. beneficiário", report.get("beneficiaryCode") or "-"),
        ("Nº requisito", report.get("requirementNumber") or "-"),
        ("Período inicial", report.get("periodStart") or "-"),
        ("Período final", report.get("periodEnd") or "-"),
        ("Internação", report.get("admissionAt") or "-"),
        ("Alta", report.get("dischargeAt") or "-"),
    ]
    table = Table([["Campo", "Valor"], *fields], colWidths=[48 * mm, 125 * mm], repeatRows=1)
    table.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2d5a27")),
                               ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                               ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                               ("GRID", (0, 0), (-1, -1), .25, colors.HexColor("#dce1df")),
                               ("FONTSIZE", (0, 0), (-1, -1), 9),
                               ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f6f8f6")]),
                               ("PADDING", (0, 0), (-1, -1), 6)]))
    story.extend([table, Spacer(1, 6 * mm), Paragraph("Procedimentos", styles["Heading3"])])
    procedures = [["Código", "Descrição", "Origem", "Data"]]
    procedures.extend([[item.get("code", ""), item.get("description", ""), item.get("originCode", ""), item.get("performedAt", "")] for item in report.get("procedures", [])])
    if len(procedures) == 1:
        procedures.append(["-", "Nenhum procedimento informado", "-", "-"])
    proc_table = Table(procedures, colWidths=[30 * mm, 88 * mm, 28 * mm, 27 * mm], repeatRows=1)
    proc_table.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e5e5e5")),
                                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                                    ("GRID", (0, 0), (-1, -1), .25, colors.HexColor("#dce1df")),
                                    ("FONTSIZE", (0, 0), (-1, -1), 8), ("PADDING", (0, 0), (-1, -1), 5)]))
    story.append(proc_table)
    details = report.get("details") or {}
    if details:
        story.append(Spacer(1, 6 * mm))
        detail_style = styles["Normal"].clone("interchange-detail")
        detail_style.fontSize = 8
        detail_style.leading = 10
        detail_rows = [[label, "Sim" if details.get(field) == "yes" else "Não" if details.get(field) == "no" else "-",
                        details.get(field.replace("IE_", "DT_"), "-"), details.get(field.replace("IE_", "DS_"), "-")]
                       for field, label in QUESTION_LABELS.items()
                       if field in details]
        if detail_rows:
            detail_rows = [[Paragraph(str(value), detail_style) for value in row] for row in detail_rows]
            detail_table = Table([["Item", "Realizado", "Data", "Justificativa"], *detail_rows],
                                 colWidths=[76 * mm, 22 * mm, 25 * mm, 50 * mm], repeatRows=1)
            detail_table.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e5e5e5")),
                                              ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                                              ("GRID", (0, 0), (-1, -1), .25, colors.HexColor("#dce1df")),
                                              ("FONTSIZE", (0, 0), (-1, -1), 8), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                                              ("PADDING", (0, 0), (-1, -1), 5)]))
            story.append(KeepTogether([Paragraph("Detalhes da análise", styles["Heading3"]), detail_table]))
        section_rows = []
        for field, label in (("DS_INDICACAO_CLINICA", "Indicação clínica"), ("DS_EVOLUCAO_CLINICA", "Evolução clínica"), ("DS_JUSTIFICATIVA", "Justificativa"), ("DS_ACAO_AUDITORIA", "Ações de auditoria")):
            if details.get(field):
                section_rows.append([label, details[field]])
        if section_rows:
            story.append(Spacer(1, 6 * mm))
            rows = [[Paragraph(str(value), detail_style) for value in row] for row in section_rows]
            section_table = Table([["Seção", "Descrição"], *rows], colWidths=[45 * mm, 128 * mm], repeatRows=1)
            section_table.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e5e5e5")),
                                               ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                                               ("GRID", (0, 0), (-1, -1), .25, colors.HexColor("#dce1df")),
                                               ("FONTSIZE", (0, 0), (-1, -1), 8), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                                               ("PADDING", (0, 0), (-1, -1), 5)]))
            story.append(KeepTogether([Paragraph("Considerações e auditoria", styles["Heading3"]), section_table]))
        utilization_rows = []
        for flag, label in UTILIZATION_LABELS.items():
            if flag in details:
                description = details.get(flag.replace("IE_", "DS_"), "-")
                posology = details.get(flag.replace("IE_", "DS_") + "_POSOLOGIA", "-")
                utilization_rows.append([label, "Sim" if details[flag] == "yes" else "Não", description or "-", posology or "-"])
        if utilization_rows:
            story.append(Spacer(1, 6 * mm))
            rows = [[Paragraph(str(value), detail_style) for value in row] for row in utilization_rows]
            utilization_table = Table([["Utilização", "Realizado", "Descrição", "Posologia"], *rows],
                                      colWidths=[35 * mm, 22 * mm, 65 * mm, 51 * mm], repeatRows=1)
            utilization_table.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e5e5e5")),
                                                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                                                    ("GRID", (0, 0), (-1, -1), .25, colors.HexColor("#dce1df")),
                                                    ("FONTSIZE", (0, 0), (-1, -1), 8), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                                                    ("PADDING", (0, 0), (-1, -1), 5)]))
            story.append(KeepTogether([Paragraph("Utilizações", styles["Heading3"]), utilization_table]))
        if details.get("NR_SEQ_GRUPO_MEMBRO_MED"):
            member_code = str(details["NR_SEQ_GRUPO_MEMBRO_MED"])
            member_value = f"{member_name} (código {member_code})" if member_name else member_code
            story.extend([Spacer(1, 6 * mm), KeepTogether([Paragraph("Membro da equipe", styles["Heading3"]),
                          Paragraph(member_value, detail_style)])])
    document.build(story)
    return output.getvalue()
