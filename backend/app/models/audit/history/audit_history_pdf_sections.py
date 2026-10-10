"""Seções visuais do PDF de histórico da auditoria."""

from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, Spacer, Table, TableStyle

from app.models.audit.history.audit_history_common import (
    format_currency,
    group_guides_by_provider,
    history_totals,
)


def _style(header_color: str, alternating: bool = False) -> TableStyle:
    rules = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(header_color)),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#dce1df")),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]
    if header_color == "#2d5a27":
        rules.extend(
            [
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    if alternating:
        rules.append(
            (
                "ROWBACKGROUNDS",
                (0, 1),
                (-1, -1),
                [colors.white, colors.HexColor("#f6f8f6")],
            )
        )
    return TableStyle(rules)


def build_guide_rows(history: dict) -> list[list[str]]:
    return [
        [
            guide["number"],
            guide["provider"],
            guide["issuedDate"],
            guide["type"],
            format_currency(guide["originalValue"]),
            format_currency(guide["currentValue"]),
            format_currency(guide["discountValue"]),
            str(guide["itemQuantity"]),
            guide["status"],
        ]
        for guide in history["guides"]
    ]


def build_provider_rows(history: dict) -> list[list[str]]:
    rows = []
    for provider, guides in group_guides_by_provider(history["guides"]).items():
        totals = history_totals(guides)
        rows.append(
            [
                provider,
                str(len(guides)),
                format_currency(totals["original"]),
                format_currency(totals["current"]),
                format_currency(totals["discount"]),
            ]
        )
    return rows


def append_summary_section(story: list, history: dict, totals: dict, styles) -> None:
    table = Table(
        [
            [
                "Valor original total",
                "Valor vigente total",
                "Valor glosado total",
                "Qtd. de guias",
                "Qtd. de itens",
                "Status da análise",
            ],
            [
                format_currency(totals["original"]),
                format_currency(totals["current"]),
                format_currency(totals["discount"]),
                str(len(history["guides"])),
                str(totals["items"]),
                history["status"],
            ],
        ],
        colWidths=[43 * mm] * 6,
    )
    style = _style("#f5f6f7")
    style.add("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#26354b"))
    style.add("TOPPADDING", (0, 0), (-1, -1), 7)
    style.add("BOTTOMPADDING", (0, 0), (-1, -1), 7)
    table.setStyle(style)
    story.extend([table, Spacer(1, 6 * mm)])


def append_guides_section(story: list, history: dict, styles) -> None:
    normal = styles["Normal"].clone("history-cell")
    normal.fontSize, normal.leading = 7, 9
    header = styles["Normal"].clone("history-header")
    header.fontSize, header.leading = 7, 9
    headers = [
        "Guia",
        "Prestador",
        "Emissão",
        "Tipo",
        "Valor original",
        "Valor vigente",
        "Valor glosado",
        "Qtd. itens",
        "Situação",
    ]
    rows = [
        [Paragraph(value, header) for value in headers],
        *[
            [Paragraph(str(value or "-"), normal) for value in row]
            for row in build_guide_rows(history)
        ],
    ]
    table = Table(
        rows,
        repeatRows=1,
        colWidths=[
            19 * mm,
            38 * mm,
            24 * mm,
            31 * mm,
            28 * mm,
            28 * mm,
            28 * mm,
            20 * mm,
            25 * mm,
        ],
    )
    table.setStyle(_style("#2d5a27", alternating=True))
    story.extend(
        [Paragraph("Guias da análise", styles["Heading3"]), Spacer(1, 3 * mm), table]
    )


def append_provider_section(story: list, history: dict, totals: dict, styles) -> None:
    table = Table(
        [
            [
                "Prestador",
                "Qtd. guias",
                "Valor original",
                "Valor vigente",
                "Valor glosado",
            ],
            *build_provider_rows(history),
        ],
        repeatRows=1,
        colWidths=[65 * mm, 30 * mm, 48 * mm, 48 * mm, 48 * mm],
    )
    table.setStyle(_style("#e5e5e5"))
    story.extend(
        [
            PageBreak(),
            Paragraph("Detalhamento por prestador", styles["Heading3"]),
            Spacer(1, 3 * mm),
            table,
            Spacer(1, 6 * mm),
            Paragraph(
                f"Total de guias: {len(history['guides'])} | Valor original: {format_currency(totals['original'])} | Valor vigente: {format_currency(totals['current'])} | Valor glosado: {format_currency(totals['discount'])}",
                styles["Normal"],
            ),
        ]
    )
