"""Leitura dos materiais e procedimentos ligados a ocorrências do tipo Protocolo."""

from typing import Any

from app.services.admin.catalogs.occurrence_attachments import (
    get_occurrence_attachments,
)
from app.services.admin.catalogs.occurrence_protocol_information import (
    get_occurrence_protocol_information_index,
)
from app.services.admin.catalogs.occurrences_catalog import (
    get_occurrence_catalog,
    get_occurrence_filter_items,
    get_occurrence_rule_filters,
    get_occurrence_rules,
)


def get_protocol_occurrence_item_index(connection: Any) -> list[dict[str, Any]]:
    catalog = get_occurrence_catalog(connection)
    protocols = [
        occurrence for occurrence in catalog if occurrence["occurrenceType"] == "P"
    ]
    occurrences = _load_occurrences(connection, protocols)
    information_by_sequence = get_occurrence_protocol_information_index(connection)
    for occurrence in occurrences:
        information = information_by_sequence.get(occurrence["sequence"], {})
        occurrence["displayInformation"] = _display_information(information)
        occurrence["attachments"] = get_occurrence_attachments(
            connection, occurrence["sequence"]
        )
    return occurrences


def get_protocol_item_duplicates(
    connection: Any, occurrence_sequence: int
) -> list[dict[str, Any]]:
    catalog = get_occurrence_catalog(connection)
    occurrence = next(
        (item for item in catalog if item["sequence"] == occurrence_sequence), None
    )
    if occurrence is None:
        raise LookupError("A ocorrência ativa não foi encontrada no Tasy.")

    existing_protocols = [
        item
        for item in catalog
        if item["occurrenceType"] == "P" and item["sequence"] != occurrence_sequence
    ]
    loaded_occurrences = _load_occurrences(
        connection, [occurrence, *existing_protocols]
    )
    loaded_by_sequence = {item["sequence"]: item for item in loaded_occurrences}
    target_items = _flatten_items(loaded_by_sequence[occurrence_sequence])

    duplicates = []
    for protocol in existing_protocols:
        protocol_data = loaded_by_sequence[protocol["sequence"]]
        matches = [
            {
                "type": target_item["type"],
                "code": _item_code(target_item),
                "description": _item_description(target_item),
            }
            for target_item in target_items
            if any(
                _items_match(target_item, protocol_item)
                for protocol_item in _flatten_items(protocol_data)
            )
        ]
        if matches:
            duplicates.append(
                {
                    "sequence": protocol_data["sequence"],
                    "code": protocol_data["code"],
                    "description": protocol_data["description"],
                    "items": _unique_matches(matches),
                }
            )

    return duplicates


def _load_occurrences(
    connection: Any, occurrences: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    results = []
    for occurrence in occurrences:
        rules = []
        for rule in get_occurrence_rules(connection, occurrence["sequence"]):
            filters = []
            for rule_filter in get_occurrence_rule_filters(
                connection, occurrence["sequence"], rule["sequence"]
            ):
                items = get_occurrence_filter_items(
                    connection,
                    occurrence["sequence"],
                    rule["sequence"],
                    rule_filter["sequence"],
                )
                filters.append({**rule_filter, "items": items})
            rules.append({**rule, "filters": filters})
        results.append({**occurrence, "rules": rules})
    return results


def _flatten_items(occurrence: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        item
        for rule in occurrence["rules"]
        for rule_filter in rule["filters"]
        for item in rule_filter["items"]
    ]


def _items_match(left: dict[str, Any], right: dict[str, Any]) -> bool:
    item_type = str(left.get("type") or "").strip().upper()
    if item_type != str(right.get("type") or "").strip().upper():
        return False

    left_code = _item_code(left)
    right_code = _item_code(right)
    if not left_code or left_code != right_code:
        return False

    if item_type == "M":
        for field in ("structureCode", "materialSequence"):
            left_value = _normalize_code(left.get(field))
            right_value = _normalize_code(right.get(field))
            if left_value and right_value and left_value != right_value:
                return False
    return True


def _item_code(item: dict[str, Any]) -> str:
    field = (
        "procedureCode"
        if str(item.get("type") or "").upper() == "P"
        else "materialCode"
    )
    return _normalize_code(item.get(field))


def _item_description(item: dict[str, Any]) -> str:
    field = (
        "procedureDescription"
        if str(item.get("type") or "").upper() == "P"
        else "materialDescription"
    )
    return str(item.get(field) or "").strip()


def _normalize_code(value: Any) -> str:
    return str(value or "").strip().upper()


def _unique_matches(matches: list[dict[str, Any]]) -> list[dict[str, Any]]:
    result = []
    seen = set()
    for match in matches:
        key = (match["type"], match["code"], match["description"])
        if key not in seen:
            seen.add(key)
            result.append(match)
    return result


def _display_information(information: dict[str, Any]) -> list[dict[str, str]]:
    configured_fields = (
        ("showTechnicalDescription", "technicalDescription", "Descrição Técnica"),
        ("showIndications", "indications", "Indicações"),
        ("showReleaseCriteria", "releaseCriteria", "Critérios de Liberação"),
        (
            "showRemunerationCriteria",
            "remunerationCriteria",
            "Critérios de Remuneração",
        ),
        (
            "showExchangeRemunerationCriteria",
            "exchangeRemunerationCriteria",
            "Critérios de Remuneração de Intercâmbio",
        ),
        ("showReferences", "references", "Referências"),
    )
    return [
        {"label": label, "content": str(information.get(content_key) or "").strip()}
        for visible_key, content_key, label in configured_fields
        if information.get(visible_key)
        and str(information.get(content_key) or "").strip()
    ]
