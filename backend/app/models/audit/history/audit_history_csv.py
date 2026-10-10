from app.models.audit.history.audit_history_common import (
    format_currency,
    format_decimal,
    group_guides_by_provider,
    history_totals,
)


def history_rows(history: dict) -> list[list[str]]:
    header = [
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
    rows = [header]
    for guide in history["guides"]:
        rows.append(
            [
                guide["number"],
                guide["provider"],
                guide["issuedDate"],
                guide["type"],
                format_decimal(guide["originalValue"]),
                format_decimal(guide["currentValue"]),
                format_decimal(guide["discountValue"]),
                str(guide["itemQuantity"]),
                guide["status"],
            ]
        )
    return rows


def build_history_csv(history: dict) -> bytes:
    totals = history_totals(history["guides"])
    rows = (
        [
            [f"Relatório da Análise - Auditoria nº {history['auditNumber']}"],
            ["Gerado em", history["generatedAt"]],
            ["Operadora", history["operator"]],
            ["Auditor", history["auditor"]],
            [],
            ["RESUMO"],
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
            [],
            ["GUIAS DA ANÁLISE"],
        ]
        + history_rows(history)
        + [
            [],
            ["DETALHAMENTO POR PRESTADOR"],
            [
                "Prestador",
                "Qtd. guias",
                "Valor original",
                "Valor vigente",
                "Valor glosado",
            ],
        ]
    )

    for provider, guides in group_guides_by_provider(history["guides"]).items():
        provider_totals = history_totals(guides)
        rows.append(
            [
                provider,
                str(len(guides)),
                format_currency(provider_totals["original"]),
                format_currency(provider_totals["current"]),
                format_currency(provider_totals["discount"]),
            ]
        )

    rows.extend(
        [
            [],
            [
                "TOTAL GERAL",
                str(len(history["guides"])),
                format_currency(totals["original"]),
                format_currency(totals["current"]),
                format_currency(totals["discount"]),
            ],
        ]
    )
    return (
        "\ufeff"
        + "\n".join(
            ";".join(f'"{value.replace(chr(34), chr(34) * 2)}"' for value in row)
            for row in rows
        )
    ).encode("utf-8")
