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


def format_decimal(value: float) -> str:
    return f"{value:.2f}"
