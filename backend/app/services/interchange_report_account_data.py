"""Dados da conta usados no formulário de relatório de intercâmbio."""

from datetime import datetime
from typing import Any


INTERCHANGE_REPORT_ACCOUNT_DATA_SQL = """
    SELECT
        conta.ie_status,
        conta.dt_inicio_faturamento,
        conta.dt_fim_faturamento,
        conta.dt_entrada,
        conta.dt_alta,
        conta.nr_seq_guia,
        seg.cd_cad_benef,
        SUBSTR(pls_obter_dados_segurado(conta.nr_seq_segurado, 'N'), 1, 255) AS nm_beneficiario,
        SUBSTR(pls_obter_idade_segurado(conta.nr_seq_segurado, SYSDATE, 'D'), 1, 30) AS ds_idade_benef
    FROM pls_conta conta
    LEFT JOIN pls_segurado seg
        ON seg.nr_sequencia = conta.nr_seq_segurado
    WHERE conta.nr_sequencia = :nr_seq_conta
      AND conta.nr_seq_analise = :nr_seq_analise
"""


INTERCHANGE_REPORT_PROCEDURES_SQL = """
    SELECT
        item.cd_procedimento,
        procedimento.ds_procedimento,
        item.dt_item,
        item.ie_origem_proced,
        SUBSTR(NVL(obter_valor_dominio(30, item.ie_origem_proced), ''), 1, 255)
            AS ds_origem_proced
    FROM w_pls_analise_item item
    LEFT JOIN procedimento
        ON procedimento.cd_procedimento = item.cd_procedimento
       AND procedimento.ie_origem_proced = item.ie_origem_proced
    WHERE item.nr_seq_analise = :nr_seq_analise
      AND item.nr_id_transacao = :nr_id_transacao
      AND item.nr_seq_conta = :nr_seq_conta
      AND item.ie_tipo_despesa = '1'
      AND item.ie_tipo_linha = 'IC'
      AND item.nr_seq_conta_proc IS NOT NULL
      AND item.nr_seq_proc_partic IS NULL
    ORDER BY item.nr_ordem_1, item.nr_ordem_2
"""


def format_datetime(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%dT%H:%M") if value else ""


def format_date(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%d") if value else ""


def get_interchange_report_account_data(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    nr_id_transacao: int | None,
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            INTERCHANGE_REPORT_ACCOUNT_DATA_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_seq_conta": nr_seq_conta,
            },
        )
        row = cursor.fetchone()
        if row is None:
            return None

        (
            status,
            billing_start_at,
            billing_end_at,
            entry_at,
            discharge_at,
            guide_number,
            beneficiary_code,
            beneficiary_name,
            beneficiary_age,
        ) = row
        result = {
            "partialAccount": status == "A",
            "periodStart": format_datetime(billing_start_at),
            "periodEnd": format_datetime(billing_end_at),
            "patientName": str(beneficiary_name or "").strip(),
            "requirementNumber": str(guide_number or ""),
            "beneficiaryCode": str(beneficiary_code or ""),
            "patientAge": str(beneficiary_age or "").strip(),
            "admissionAt": format_datetime(entry_at),
            "dischargeAt": format_datetime(discharge_at),
        }
        if nr_id_transacao is None:
            result["procedures"] = []
            return result

        cursor.execute(
            INTERCHANGE_REPORT_PROCEDURES_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_seq_conta": nr_seq_conta,
                "nr_id_transacao": nr_id_transacao,
            },
        )
        result["procedures"] = [
            {
                "code": str(code or ""),
                "description": str(description or "").strip(),
                "performedAt": format_date(performed_at),
                "originCode": str(origin_code or ""),
                "origin": str(origin or "").strip(),
            }
            for code, description, performed_at, origin_code, origin in cursor.fetchall()
        ]
        return result
    finally:
        cursor.close()
