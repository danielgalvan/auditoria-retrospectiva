"""Adaptador da identificação de cooperados feita pelo Oracle."""

import json
from typing import Any

import oracledb


def enrich_account_cooperators(connection: Any, audits: list[dict[str, Any]]) -> None:
    """Associa cada conta ao resultado de identificação produzido no Tasy."""
    account_numbers = sorted(
        {
            int(number)
            for audit in audits
            for guide in audit.get("selectedGuides", [])
            for number in guide.get("accountNumbers", [])
        }
    )
    if not account_numbers:
        return

    cooperators_by_account: dict[str, dict[str, str]] = {}
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_PRESTADOR_PCK.OBTER_COOPERADOS_POR_CONTAS",
            [json.dumps(account_numbers), output],
        )
        result_cursor = output.getvalue()
        for account_number, _guide_number, status, identity, name, beneficiary in result_cursor.fetchall():
            cooperators_by_account[str(account_number)] = {
                "cooperatorStatus": str(status or "not_found").strip(),
                "cooperatorKey": str(identity or "").strip(),
                "cooperatorName": str(name or "").strip(),
                "beneficiaryName": str(beneficiary or "").strip(),
            }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()

    for audit in audits:
        account_ids = dict.fromkeys(
            str(number)
            for guide in audit.get("selectedGuides", [])
            for number in guide.get("accountNumbers", [])
        )
        audit["accountCooperators"] = [
            {"accountNumber": account_number, **cooperators_by_account.get(
                account_number,
                {
                    "cooperatorStatus": "not_found",
                    "cooperatorKey": "",
                    "cooperatorName": "",
                    "beneficiaryName": "",
                },
            )}
            for account_number in account_ids
        ]
