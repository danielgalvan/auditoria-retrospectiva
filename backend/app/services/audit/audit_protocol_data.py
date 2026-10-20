"""Consulta do protocolo delegada ao Oracle."""

from typing import Any
import oracledb

from app.services.audit.listing.audit_list_formatting import (
    format_audit_currency,
    format_audit_date,
)

PROTOCOL_STATUS = {
    "1": "Recebido",
    "2": "Em análise",
    "3": "Analisado e aguardando liberação",
    "4": "Liberado para pagamento",
    "5": "Encerrado sem pagamento",
    "6": "Pago",
    "7": "Encerrado A700",
}


def _map_protocol_row(row):
    return {
        "protocolNumber": str(row[0]),
        "receivedAt": format_audit_date(row[1], ""),
        "protocolAt": format_audit_date(row[2], ""),
        "providerProtocolNumber": str(row[3] or ""),
        "competenceMonth": format_audit_date(row[4], ""),
        "provider": row[5] or "",
        "providerClassification": row[6] or "",
        "guideType": row[7] or "",
        "cooperative": row[8] or "",
        "presentationType": {"A": "Apresentação", "R": "Reapresentação"}.get(
            row[9], row[9] or ""
        ),
        "maximumQuantity": str(row[10] or ""),
        "providerTotalValue": format_audit_currency(row[11]),
        "physicalGuide": row[12] == "S",
        "observation": row[13] or "",
        "publishObservation": row[14] == "S",
        "protocolOrigin": row[15] or "",
        "status": PROTOCOL_STATUS.get(str(row[16] or ""), str(row[16] or "")),
        "cancellationReason": row[17] or "",
        "cancellationJustification": row[18] or "",
        "providerUf": row[19] or "",
        "providerType": row[20] or "",
        "tissVersion": row[21] or "",
        "analysisBatch": str(row[22] or ""),
        "presentedValue": format_audit_currency(row[23]),
        "releasedValue": format_audit_currency(row[24]),
        "discountedValue": format_audit_currency(row[25]),
        "coparticipationValue": format_audit_currency(row[26]),
        "pendingValue": format_audit_currency(row[27]),
        "beneficiaryValue": format_audit_currency(row[28]),
    }


def get_audit_protocol(connection: Any, protocol_number: int):
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_DETALHE_PROTOCOLO",
            [protocol_number, out],
        )
        r = out.getvalue()
        row = r.fetchone()
        if not row:
            return None
        return _map_protocol_row(row)
    finally:
        try:
            if r is not None:
                r.close()
        finally:
            c.close()


def get_audit_protocols(connection: Any, audit_number: int) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    output = cursor.var(oracledb.CURSOR)
    result_cursor = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PROTOCOLOS_ANALISE",
            [audit_number, output],
        )
        result_cursor = output.getvalue()
        protocols = []
        for row in result_cursor.fetchall():
            protocol = _map_protocol_row(row)
            protocol["accountCount"] = int(row[29] or 0)
            protocols.append(protocol)
        return protocols
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()


def get_account_protocol_number(
    connection: Any, audit_number: int, account_number: int
):
    c = connection.cursor()
    out = c.var(int)
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PROTOCOLO_CONTA",
            [audit_number, account_number, out],
        )
        v = out.getvalue()
        return int(v) if v is not None else None
    finally:
        c.close()
