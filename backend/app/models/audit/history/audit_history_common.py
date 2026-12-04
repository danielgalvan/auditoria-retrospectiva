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
    from app.formatting import format_pt_br_currency

    return format_pt_br_currency(value)


def format_decimal(value: float) -> str:
    return f"{value:.2f}"
