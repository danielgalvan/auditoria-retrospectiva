"""Consulta do detalhe do protocolo vinculado à conta auditada."""

from typing import Any


PROTOCOL_STATUS = {
    "1": "Recebido",
    "2": "Em análise",
    "3": "Analisado e aguardando liberação",
    "4": "Liberado para pagamento",
    "5": "Encerrado sem pagamento",
    "6": "Pago",
    "7": "Encerrado A700",
}


PROTOCOL_DETAIL_SQL = """
    SELECT a.nr_sequencia,
           a.dt_recebimento,
           a.dt_protocolo,
           a.nr_protocolo_prestador,
           a.dt_mes_competencia,
           SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'N'), 1, 255),
           SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'CLA'), 1, 255),
           SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255),
           SUBSTR(pls_obter_nome_congenere(a.nr_seq_congenere), 1, 255),
           a.ie_apresentacao,
           a.qt_contas_informadas,
           a.vl_total_imp,
           a.ie_guia_fisica,
           a.ds_observacao,
           a.ie_observacao_tiss,
           SUBSTR(obter_valor_dominio(3470, a.ie_origem_protocolo), 1, 255),
           a.ie_status,
           SUBSTR(NVL((SELECT x.nr_sequencia || ' - ' || x.ds_motivo_cancelamento
                         FROM pls_motivo_cancel_conta x
                        WHERE x.nr_sequencia = a.nr_seq_motivo_cancel), ''), 1, 175),
           a.ds_motivo_canc,
           SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'UF'), 1, 2),
           SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'TP'), 1, 255),
           a.cd_versao_tiss,
           a.nr_seq_lote_conta,
           a.vl_cobrado,
           a.vl_total,
           a.vl_glosa,
           a.vl_coparticipacao,
           a.vl_pendente,
           a.vl_total_beneficiario
      FROM pls_protocolo_conta a
     WHERE a.nr_sequencia = :nr_seq_protocolo
"""


def _date(value: Any) -> str:
    return value.strftime("%d/%m/%Y") if value else ""


def _value(value: Any) -> str:
    return f"R$ {float(value or 0):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def get_audit_protocol(connection: Any, protocol_number: int) -> dict[str, str] | None:
    cursor = connection.cursor()
    try:
        cursor.execute(PROTOCOL_DETAIL_SQL, nr_seq_protocolo=protocol_number)
        row = cursor.fetchone()
        if not row:
            return None
        return {
            "protocolNumber": str(row[0]), "receivedAt": _date(row[1]), "protocolAt": _date(row[2]),
            "providerProtocolNumber": str(row[3] or ""), "competenceMonth": _date(row[4]),
            "provider": row[5] or "", "providerClassification": row[6] or "", "guideType": row[7] or "",
            "cooperative": row[8] or "",
            "presentationType": {
                "A": "Apresentação",
                "R": "Reapresentação",
            }.get(row[9], row[9] or ""),
            "maximumQuantity": str(row[10] or ""), "providerTotalValue": _value(row[11]),
            "physicalGuide": row[12] == "S", "observation": row[13] or "", "publishObservation": row[14] == "S",
            "protocolOrigin": row[15] or "",
            "status": PROTOCOL_STATUS.get(str(row[16] or ""), str(row[16] or "")),
            "cancellationReason": row[17] or "",
            "cancellationJustification": row[18] or "", "providerUf": row[19] or "", "providerType": row[20] or "",
            "tissVersion": row[21] or "", "analysisBatch": str(row[22] or ""), "presentedValue": _value(row[23]),
            "releasedValue": _value(row[24]), "discountedValue": _value(row[25]), "coparticipationValue": _value(row[26]),
            "pendingValue": _value(row[27]), "beneficiaryValue": _value(row[28]),
        }
    finally:
        cursor.close()


def get_account_protocol_number(
    connection: Any, audit_number: int, account_number: int
) -> int | None:
    """Obtém o protocolo da conta quando a tela não preservou a linha W."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT nr_seq_protocolo
              FROM pls_conta
             WHERE nr_sequencia = :account_number
               AND nr_seq_analise = :audit_number
            """,
            audit_number=audit_number,
            account_number=account_number,
        )
        row = cursor.fetchone()
        return int(row[0]) if row and row[0] is not None else None
    finally:
        cursor.close()
