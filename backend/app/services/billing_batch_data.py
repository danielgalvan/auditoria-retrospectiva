"""Consulta do lote de faturamento vinculado à análise."""

from datetime import datetime
from typing import Any


BILLING_BATCH_DATA_SQL = """
    SELECT
        temp.nr_seq_lote_protocolo AS numero_lote,
        temp.nm_prestador_f AS prestador,
        temp.nr_fatura_f AS nr_fatura,
        fatura.dt_emissao_fatura,
        fatura.dt_recebimento_fatura,
        fatura.dt_vencimento_fatura,
        fatura.nm_usuario,
        obter_desc_usuario(fatura.nm_usuario) AS usuario_cadastro,
        (
            SELECT MAX(item.nr_seq_requisicao)
                   KEEP (DENSE_RANK LAST ORDER BY item.nr_id_transacao)
            FROM w_pls_analise_item item
            WHERE item.nr_seq_analise = :nr_seq_analise
        ) AS nr_seq_requisicao,
        pessoa_juridica.nr_ddi_telefone,
        pessoa_juridica.nr_ddd_telefone,
        pessoa_juridica.nr_telefone,
        pessoa_juridica.ds_email
FROM pls_analise_conta_temp temp
LEFT JOIN ptu_fatura fatura
    ON fatura.nr_fatura = TO_CHAR(temp.nr_fatura_f)
LEFT JOIN pls_prestador prestador
    ON prestador.nr_sequencia = temp.nr_seq_prestador
LEFT JOIN pessoa_juridica
    ON pessoa_juridica.cd_cgc = prestador.cd_cgc
WHERE temp.nr_sequencia = :nr_seq_analise
  AND temp.nr_id_transacao = COALESCE(
      (
          SELECT MAX(transacao_solicitada.nr_id_transacao)
          FROM pls_analise_conta_temp transacao_solicitada
          WHERE transacao_solicitada.nr_sequencia = :nr_seq_analise
            AND transacao_solicitada.nr_id_transacao = :nr_id_transacao
      ),
      (
          SELECT MAX(ultima_transacao.nr_id_transacao)
          FROM pls_analise_conta_temp ultima_transacao
          WHERE ultima_transacao.nr_sequencia = :nr_seq_analise
      )
  )
"""


def format_date(value: datetime | None) -> str:
    return value.strftime("%d/%m/%Y") if value else "N/A"


def format_phone(country_code: Any, area_code: Any, number: Any) -> str:
    """Formata o telefone cadastrado na pessoa jurídica."""
    digits = "".join(character for character in str(number or "") if character.isdigit())
    area_digits = "".join(character for character in str(area_code or "") if character.isdigit())
    country_digits = "".join(character for character in str(country_code or "") if character.isdigit())

    if not digits:
        return "N/A"

    if area_digits and digits.startswith(area_digits):
        digits = digits[len(area_digits):]

    if len(digits) in (8, 9):
        digits = f"{digits[:-4]}-{digits[-4:]}"

    parts = []
    if country_digits:
        parts.append(f"+{country_digits}")
    if area_digits:
        parts.append(f"({area_digits})")
    parts.append(digits)
    return " ".join(parts)


def get_billing_batch_data(connection: Any, nr_seq_analise: int, nr_id_transacao: int) -> dict[str, str] | None:
    """Obtém o número técnico do lote/protocolo diretamente do Oracle."""
    cursor = connection.cursor()

    try:
        cursor.execute(BILLING_BATCH_DATA_SQL, {"nr_seq_analise": nr_seq_analise, "nr_id_transacao": nr_id_transacao})
        row = cursor.fetchone()

        if row is None:
            return None

        return {
            "batchNumber": str(row[0]) if row[0] is not None else "N/A",
            "provider": str(row[1] or "").strip() or "N/A",
            "invoice": str(row[2]) if row[2] is not None else "N/A",
            "billingDate": format_date(row[3]),
            "billingStartDate": format_date(row[4]),
            "billingEndDate": format_date(row[5]),
            "registrationUser": str(row[7] or row[6] or "").strip() or "N/A",
            "authorization": str(row[8]) if row[8] is not None else "N/A",
            "phone": format_phone(row[9], row[10], row[11]),
            "email": str(row[12] or "").strip() or "N/A",
        }
    finally:
        cursor.close()
