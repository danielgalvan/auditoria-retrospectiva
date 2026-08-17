import random
from io import BytesIO
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

# Consulta futura do histórico consolidado:
# SELECT guia.numero, prestador.nome, guia.data_emissao, guia.tipo,
#        guia.valor_original, guia.valor_vigente, guia.valor_glosado,
#        COUNT(item.id) AS quantidade_itens, guia.situacao
# FROM guia
# JOIN prestador ON prestador.id = guia.prestador_id
# LEFT JOIN guia_item item ON item.guia_id = guia.id
# WHERE guia.auditoria_id = :audit_number
# GROUP BY guia.numero, prestador.nome, guia.data_emissao, guia.tipo,
#          guia.valor_original, guia.valor_vigente, guia.valor_glosado, guia.situacao;


def build_audit_history(audit_number: int, audit: dict) -> dict:
    generator = random.Random(audit_number + 5000)
    providers = ["Hosp. Santa Fé", "Lab. Vida", "Clínica Imagem", "Hemocentro Regional"]
    guide_types = ["SP/SADT", "Honorário", "SP/SADT", "Pacote", "SP/SADT", "Hemoterápico"]
    statuses = ["Pendente", "Auditada", "Auditada", "Pendente", "Crítica", "Em análise"]
    guides = []

    for index in range(6):
        original = round(generator.uniform(900, 18000), 2)
        discount = round(original * generator.choice([0, 0.04, 0.08, 0.15]), 2)
        current = original - discount
        guides.append({
            "number": str(80000 + ((audit_number * 37 + index) % 18000)),
            "provider": providers[index % len(providers)],
            "issuedDate": f"{index + 1:02d}/04/2025",
            "type": guide_types[index],
            "originalValue": original,
            "currentValue": current,
            "discountValue": discount,
            "itemQuantity": generator.randint(1, 80),
            "status": statuses[index],
        })

    return {
        "auditNumber": audit_number,
        "generatedAt": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "operator": "Operadora Central",
        "auditor": audit["responsible"],
        "status": "Em conferência",
        "guides": guides,
    }


def history_rows(history: dict) -> list[list[str]]:
    header = ["Guia", "Prestador", "Emissão", "Tipo", "Valor original", "Valor vigente", "Valor glosado", "Qtd. itens", "Situação"]
    rows = [header]
    for guide in history["guides"]:
        rows.append([
            guide["number"], guide["provider"], guide["issuedDate"], guide["type"],
            format_decimal(guide["originalValue"]), format_decimal(guide["currentValue"]), format_decimal(guide["discountValue"]),
            str(guide["itemQuantity"]), guide["status"],
        ])
    return rows


def format_decimal(value: float) -> str:
    return f"{value:.2f}"


def build_history_csv(history: dict) -> bytes:
    return ("\ufeff" + "\n".join(";".join(f'"{value.replace(chr(34), chr(34) * 2)}"' for value in row) for row in history_rows(history))).encode("utf-8")


def build_history_pdf(history: dict) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(output, pagesize=landscape(A4), leftMargin=12 * mm, rightMargin=12 * mm, topMargin=12 * mm, bottomMargin=12 * mm)
    styles = getSampleStyleSheet()
    story = [Paragraph(f"Relatório da Análise - Auditoria nº {history['auditNumber']}", styles["Title"]), Spacer(1, 5 * mm), Paragraph(f"Gerado em {history['generatedAt']} | {history['operator']} | {history['auditor']}", styles["Normal"]), Spacer(1, 6 * mm)]
    data = history_rows(history)
    table = Table(data, repeatRows=1, colWidths=[19 * mm, 38 * mm, 24 * mm, 31 * mm, 28 * mm, 28 * mm, 28 * mm, 20 * mm, 25 * mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2d5a27")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#dce1df")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f6f8f6")]),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(table)
    document.build(story)
    return output.getvalue()
