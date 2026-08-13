from app.models.mock import audits


ITEM_TYPES = [
    "Resumo de internação",
    "SP/SADT",
    "Honorário individual",
    "Material hospitalar",
    "Medicamento",
]


def format_currency(value: int) -> str:
    formatted_value = f"{value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {formatted_value}"


def build_billing_items():
    items_by_audit = {}

    for audit in audits:
        item_count = 2 + (audit["number"] % 4)
        items = []

        for index in range(item_count):
            original_value = 1200 + ((audit["number"] % 10) * 450) + (index * 730)
            discount_value = 0 if index % 3 == 0 else (index * 180)

            items.append({
                "notice": "warning" if index == 0 else "error" if index == item_count - 1 else "",
                "number": f"{index + 1:03}",
                "batch": audit["batch"],
                "type": ITEM_TYPES[index % len(ITEM_TYPES)],
                "provider": audit["provider"],
                "originalValue": format_currency(original_value),
                "currentValue": format_currency(original_value - discount_value),
                "auditedValue": format_currency(discount_value),
            })

        items_by_audit[audit["number"]] = items

    return items_by_audit


billing_items_by_audit = build_billing_items()


def get_billing_items(audit_number: int):
    return billing_items_by_audit.get(audit_number, [])
