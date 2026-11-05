"""Leitura dos materiais e procedimentos ligados a ocorrências do tipo Protocolo."""

from typing import Any

import oracledb

from app.services.admin.catalogs.occurrence_attachments import (
    get_occurrence_attachments,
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
    for occurrence in occurrences:
        occurrence["attachments"] = get_occurrence_attachments(
            connection, occurrence["sequence"]
        )
    return occurrences


def get_protocol_item_duplicates(
    connection: Any, occurrence_sequence: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_DUPLICIDADES_PROTOCOLO",
            [occurrence_sequence, output],
        )
        result_cursor = output.getvalue()
        duplicates: dict[int, dict[str, Any]] = {}
        for row in result_cursor.fetchall():
            sequence = int(row[0])
            duplicate = duplicates.setdefault(
                sequence,
                {
                    "sequence": sequence,
                    "code": str(row[1] or "").strip(),
                    "description": str(row[2] or "").strip(),
                    "items": [],
                },
            )
            duplicate["items"].append(
                {
                    "type": str(row[3] or "").strip().upper(),
                    "code": str(row[4] or "").strip().upper(),
                    "description": str(row[5] or "").strip(),
                }
            )
        return list(duplicates.values())
    except oracledb.DatabaseError as error:
        if "ORA-20303" in str(error):
            raise LookupError(
                "A ocorrência ativa não foi encontrada no Tasy."
            ) from error
        raise
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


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
