"""Seções e tabelas do PDF de relatório de intercâmbio."""

from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, Spacer, Table, TableStyle

from app.models.interchange.reports.interchange_report_constants import QUESTION_LABELS, UTILIZATION_LABELS


def _gray_table_style() -> TableStyle:
    return TableStyle(
        [
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e5e5e5")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#dce1df")),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]
    )


def append_summary_and_procedures(story: list, report: dict, styles) -> None:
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
    table = Table(
        [["Campo", "Valor"], *fields], colWidths=[48 * mm, 125 * mm], repeatRows=1
    )
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2d5a27")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#dce1df")),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                (
                    "ROWBACKGROUNDS",
                    (0, 1),
                    (-1, -1),
                    [colors.white, colors.HexColor("#f6f8f6")],
                ),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.extend(
        [table, Spacer(1, 6 * mm), Paragraph("Procedimentos", styles["Heading3"])]
    )

    procedures = [["Código", "Descrição", "Origem", "Data"]]
    procedures.extend(
        [
            [
                item.get("code", ""),
                item.get("description", ""),
                item.get("originCode", ""),
                item.get("performedAt", ""),
            ]
            for item in report.get("procedures", [])
        ]
    )
    if len(procedures) == 1:
        procedures.append(["-", "Nenhum procedimento informado", "-", "-"])
    procedure_table = Table(
        procedures, colWidths=[30 * mm, 88 * mm, 28 * mm, 27 * mm], repeatRows=1
    )
    procedure_table.setStyle(_gray_table_style())
    story.append(procedure_table)


def build_detail_rows(details: dict) -> list[list[str]]:
    return [
        [
            label,
            (
                "Sim"
                if details.get(field) == "yes"
                else "Não" if details.get(field) == "no" else "-"
            ),
            details.get(field.replace("IE_", "DT_"), "-"),
            details.get(field.replace("IE_", "DS_"), "-"),
        ]
        for field, label in QUESTION_LABELS.items()
        if field in details
    ]


def build_consideration_rows(details: dict) -> list[list[str]]:
    fields = (
        ("DS_INDICACAO_CLINICA", "Indicação clínica"),
        ("DS_EVOLUCAO_CLINICA", "Evolução clínica"),
        ("DS_JUSTIFICATIVA", "Justificativa"),
        ("DS_ACAO_AUDITORIA", "Ações de auditoria"),
    )
    return [[label, details[field]] for field, label in fields if details.get(field)]


def build_utilization_rows(details: dict) -> list[list[str]]:
    rows = []
    for flag, label in UTILIZATION_LABELS.items():
        if flag in details:
            description = details.get(flag.replace("IE_", "DS_"), "-")
            posology = details.get(flag.replace("IE_", "DS_") + "_POSOLOGIA", "-")
            rows.append(
                [
                    label,
                    "Sim" if details[flag] == "yes" else "Não",
                    description or "-",
                    posology or "-",
                ]
            )
    return rows


def append_detail_sections(
    story: list, details: dict, member_name: str | None, styles
) -> None:
    if not details:
        return
    detail_style = styles["Normal"].clone("interchange-detail")
    detail_style.fontSize = 8
    detail_style.leading = 10
    story.append(Spacer(1, 6 * mm))

    detail_rows = build_detail_rows(details)
    if detail_rows:
        table = Table(
            [
                ["Item", "Realizado", "Data", "Justificativa"],
                *[
                    [Paragraph(str(value), detail_style) for value in row]
                    for row in detail_rows
                ],
            ],
            colWidths=[76 * mm, 22 * mm, 25 * mm, 50 * mm],
            repeatRows=1,
        )
        table.setStyle(_gray_table_style())
        story.append(
            KeepTogether([Paragraph("Detalhes da análise", styles["Heading3"]), table])
        )

    consideration_rows = build_consideration_rows(details)
    if consideration_rows:
        table = Table(
            [
                ["Seção", "Descrição"],
                *[
                    [Paragraph(str(value), detail_style) for value in row]
                    for row in consideration_rows
                ],
            ],
            colWidths=[45 * mm, 128 * mm],
            repeatRows=1,
        )
        table.setStyle(_gray_table_style())
        story.extend(
            [
                Spacer(1, 6 * mm),
                KeepTogether(
                    [Paragraph("Considerações e auditoria", styles["Heading3"]), table]
                ),
            ]
        )

    utilization_rows = build_utilization_rows(details)
    if utilization_rows:
        table = Table(
            [
                ["Utilização", "Realizado", "Descrição", "Posologia"],
                *[
                    [Paragraph(str(value), detail_style) for value in row]
                    for row in utilization_rows
                ],
            ],
            colWidths=[35 * mm, 22 * mm, 65 * mm, 51 * mm],
            repeatRows=1,
        )
        table.setStyle(_gray_table_style())
        story.extend(
            [
                Spacer(1, 6 * mm),
                KeepTogether([Paragraph("Utilizações", styles["Heading3"]), table]),
            ]
        )

    if details.get("NR_SEQ_GRUPO_MEMBRO_MED"):
        member_code = str(details["NR_SEQ_GRUPO_MEMBRO_MED"])
        member_value = (
            f"{member_name} (código {member_code})" if member_name else member_code
        )
        story.extend(
            [
                Spacer(1, 6 * mm),
                KeepTogether(
                    [
                        Paragraph("Membro da equipe", styles["Heading3"]),
                        Paragraph(member_value, detail_style),
                    ]
                ),
            ]
        )
