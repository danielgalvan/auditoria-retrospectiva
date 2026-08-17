from decimal import Decimal, ROUND_DOWN
import random

from app.models.mock import audits

# Consulta futura para os itens faturados exibidos na conta:
# SELECT
#     item.codigo,
#     item.descricao,
#     item.valor_vigente,
#     item.quantidade_autorizada,
#     item.quantidade_cobrada,
#     item.valor_total,
#     item.valor_glosa
# FROM faturamento_item item
# WHERE item.auditoria_id = :audit_number;

ITEM_TYPES = [
    "Resumo de internação",
    "SP/SADT",
    "Honorário individual",
    "Material hospitalar",
    "Medicamento",
]


def parse_currency(value: str) -> Decimal:
    """
    Converte valores no formato brasileiro:
    R$ 4.998,10 -> Decimal("4998.10")
    """
    return Decimal(
        value
        .replace("R$", "")
        .replace(".", "")
        .replace(",", ".")
        .strip()
    )


def format_currency(value: Decimal) -> str:
    """
    Formata Decimal para o padrão brasileiro.
    """
    value = value.quantize(Decimal("0.01"))

    formatted_value = (
        f"{value:,.2f}"
        .replace(",", "X")
        .replace(".", ",")
        .replace("X", ".")
    )

    return f"R$ {formatted_value}"


def distribute_value(
    total: Decimal,
    weights: list[float]
) -> list[Decimal]:
    """
    Distribui o valor total de forma proporcional aos pesos.

    Os valores não ficam iguais entre os itens e o último item
    recebe eventual diferença de arredondamento.
    """

    values = []

    for weight in weights:
        value = (total * Decimal(str(weight))).quantize(
            Decimal("0.01"),
            rounding=ROUND_DOWN
        )

        values.append(value)

    difference = total - sum(values)

    values[-1] += difference

    return values


def generate_weights(item_count: int, seed: int) -> list[float]:
    """
    Gera pesos pseudoaleatórios e estáveis.

    O seed baseado no número da auditoria garante que:
    - os valores pareçam aleatórios;
    - a mesma auditoria sempre tenha os mesmos valores.
    """

    generator = random.Random(seed)

    weights = [
        generator.uniform(0.5, 1.5)
        for _ in range(item_count)
    ]

    total_weight = sum(weights)

    return [
        weight / total_weight
        for weight in weights
    ]


def build_billing_items():
    items_by_audit = {}

    for audit in audits:
        audit_number = audit["number"]

        item_count = 2 + (audit_number % 4)

        original_total = parse_currency(
            audit["estimatedValue"]
        )

        current_total = parse_currency(
            audit["currentValue"]
        )

        audited_total = parse_currency(
            audit["auditedValue"]
        )

        weights = generate_weights(
            item_count,
            audit_number
        )

        original_values = distribute_value(
            original_total,
            weights
        )

        current_values = distribute_value(
            current_total,
            weights
        )

        audited_values = distribute_value(
            audited_total,
            weights
        )

        items = []

        for index in range(item_count):
            items.append({
                "notice": (
                    "warning"
                    if index == 0
                    else "error"
                    if index == item_count - 1
                    else ""
                ),
                "number": f"{index + 1:03}",
                "batch": audit["batch"],
                "type": ITEM_TYPES[index % len(ITEM_TYPES)],
                "provider": audit["provider"],
                "originalValue": format_currency(
                    original_values[index]
                ),
                "currentValue": format_currency(
                    current_values[index]
                ),
                "auditedValue": format_currency(
                    audited_values[index]
                ),
            })

        items_by_audit[audit_number] = items

    return items_by_audit


billing_items_by_audit = build_billing_items()


def get_billing_items(audit_number: int):
    return billing_items_by_audit.get(audit_number, [])
