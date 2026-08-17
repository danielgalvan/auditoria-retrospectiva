import random
from io import BytesIO
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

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


def build_audit_history(audit_number: int, audit: dict, account: dict | None = None) -> dict:
    if account:
        guides = []
        for number in sorted({item["guideNumber"] for item in account["tabs"]["general"]["items"]}):
            guide_items = [item for item in account["tabs"]["general"]["items"] if item["guideNumber"] == number]
            original = sum(item["totalValue"] for item in guide_items)
            discount = sum(item["discountValue"] for item in guide_items)
            guides.append({
                "number": number,
                "provider": audit["provider"],
                "issuedDate": guide_items[0]["date"],
                "type": "Conta consolidada",
                "originalValue": original,
                "currentValue": original - discount,
                "discountValue": discount,
                "itemQuantity": len(guide_items),
                "status": "Pendente" if len(guides) == 0 else "Auditada",
            })
        return {
            "auditNumber": audit_number,
            "generatedAt": datetime.now().strftime("%d/%m/%Y %H:%M"),
            "operator": "Operadora Central",
            "auditor": audit["responsible"],
            "status": "Em conferência",
            "guides": guides,
        }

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
    totals = history_totals(history["guides"])
    rows = [
        [f"Relatório da Análise - Auditoria nº {history['auditNumber']}"],
        ["Gerado em", history["generatedAt"]],
        ["Operadora", history["operator"]],
        ["Auditor", history["auditor"]],
        [],
        ["RESUMO"],
        ["Valor original total", "Valor vigente total", "Valor glosado total", "Qtd. de guias", "Qtd. de itens", "Status da análise"],
        [format_currency(totals["original"]), format_currency(totals["current"]), format_currency(totals["discount"]), str(len(history["guides"])), str(totals["items"]), history["status"]],
        [],
        ["GUIAS DA ANÁLISE"],
    ] + history_rows(history) + [[], ["DETALHAMENTO POR PRESTADOR"], ["Prestador", "Qtd. guias", "Valor original", "Valor vigente", "Valor glosado"]]

    for provider, guides in group_guides_by_provider(history["guides"]).items():
        provider_totals = history_totals(guides)
        rows.append([provider, str(len(guides)), format_currency(provider_totals["original"]), format_currency(provider_totals["current"]), format_currency(provider_totals["discount"])])

    rows.extend([[], ["TOTAL GERAL", str(len(history["guides"])), format_currency(totals["original"]), format_currency(totals["current"]), format_currency(totals["discount"]) ]])
    return ("\ufeff" + "\n".join(";".join(f'"{value.replace(chr(34), chr(34) * 2)}"' for value in row) for row in rows)).encode("utf-8")


def build_history_pdf(history: dict) -> bytes:
    output = BytesIO()
    document = SimpleDocTemplate(output, pagesize=landscape(A4), leftMargin=12 * mm, rightMargin=12 * mm, topMargin=12 * mm, bottomMargin=12 * mm)
    styles = getSampleStyleSheet()
    totals = history_totals(history["guides"])
    story = [Paragraph(f"Relatório da Análise - Auditoria nº {history['auditNumber']}", styles["Title"]), Spacer(1, 5 * mm), Paragraph(f"Gerado em {history['generatedAt']} | {history['operator']} | {history['auditor']}", styles["Normal"]), Spacer(1, 5 * mm)]
    summary = Table([
        ["Valor original total", "Valor vigente total", "Valor glosado total", "Qtd. de guias", "Qtd. de itens", "Status da análise"],
        [format_currency(totals["original"]), format_currency(totals["current"]), format_currency(totals["discount"]), str(len(history["guides"])), str(totals["items"]), history["status"]],
    ], colWidths=[43 * mm] * 6)
    summary.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f5f6f7")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#26354b")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#dce1df")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.extend([summary, Spacer(1, 6 * mm), Paragraph("Guias da análise", styles["Heading3"]), Spacer(1, 3 * mm)])
    data = [["Guia", "Prestador", "Emissão", "Tipo", "Valor original", "Valor vigente", "Valor glosado", "Qtd. itens", "Situação"]]
    data.extend([
        [guide["number"], guide["provider"], guide["issuedDate"], guide["type"], format_currency(guide["originalValue"]), format_currency(guide["currentValue"]), format_currency(guide["discountValue"]), str(guide["itemQuantity"]), guide["status"]]
        for guide in history["guides"]
    ])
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
    story.extend([PageBreak(), Paragraph("Detalhamento por prestador", styles["Heading3"]), Spacer(1, 3 * mm)])
    provider_rows = [["Prestador", "Qtd. guias", "Valor original", "Valor vigente", "Valor glosado"]]
    for provider, guides in group_guides_by_provider(history["guides"]).items():
        provider_totals = history_totals(guides)
        provider_rows.append([provider, str(len(guides)), format_currency(provider_totals["original"]), format_currency(provider_totals["current"]), format_currency(provider_totals["discount"])])
    provider_table = Table(provider_rows, repeatRows=1, colWidths=[65 * mm, 30 * mm, 48 * mm, 48 * mm, 48 * mm])
    provider_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e5e5e5")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#dce1df")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.extend([provider_table, Spacer(1, 6 * mm), Paragraph(f"Total de guias: {len(history['guides'])} | Valor original: {format_currency(totals['original'])} | Valor vigente: {format_currency(totals['current'])} | Valor glosado: {format_currency(totals['discount'])}", styles["Normal"])])
    document.build(story)
    return output.getvalue()


def history_totals(guides: list[dict]) -> dict:
    return {
        "original": sum(guide["originalValue"] for guide in guides),
        "current": sum(guide["currentValue"] for guide in guides),
        "discount": sum(guide["discountValue"] for guide in guides),
        "items": sum(guide["itemQuantity"] for guide in guides),
    }


def group_guides_by_provider(guides: list[dict]) -> dict:
    groups = {}
    for guide in guides:
        groups.setdefault(guide["provider"], []).append(guide)
    return groups


def format_currency(value: float) -> str:
    return f"R$ {value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
