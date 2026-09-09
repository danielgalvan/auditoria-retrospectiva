"""Consulta das autorizações vinculadas à guia da conta."""

from typing import Any


AUTHORIZATIONS_SQL = """
    SELECT DECODE(b.ds_biometria, NULL, obter_desc_expressao(943200, NULL), 'Sim'),
           a.nr_sequencia,
           b.nr_seq_requisicao,
           a.dt_solicitacao,
           a.dt_autorizacao,
           (SELECT MAX(x.nr_liminar)
              FROM pls_req_liminar_judicial x
             WHERE x.nr_seq_requisicao = b.nr_seq_requisicao),
           DECODE(SUBSTR(pls_obter_se_lote_anexo_guia(a.nr_sequencia), 1, 1),
                  'S', 'Sim', obter_desc_expressao(943200, NULL)),
           a.dt_validade_senha
      FROM pls_guia_plano a
      LEFT JOIN pls_execucao_requisicao b ON b.nr_seq_guia = a.nr_sequencia
     WHERE (a.nr_sequencia = :nr_seq_guia
            OR a.nr_seq_guia_principal = :nr_seq_guia)
       AND a.ie_status <> '3'
     ORDER BY 1
"""


def _format_date(value: Any) -> str | None:
    return value.isoformat() if value else None


def get_audit_authorizations(connection: Any, nr_seq_guia: int) -> list[dict[str, Any]]:
    """Retorna a guia principal e as eventuais guias filhas para autorização."""
    cursor = connection.cursor()
    try:
        cursor.execute(AUTHORIZATIONS_SQL, nr_seq_guia=nr_seq_guia)
        return [
            {
                "biometrics": row[0] or "",
                "guideNumber": str(row[1]),
                "requestNumber": str(row[2]) if row[2] is not None else "",
                "requestedAt": _format_date(row[3]),
                "authorizedAt": _format_date(row[4]),
                "injunctionNumber": str(row[5]) if row[5] is not None else "",
                "attachmentBatch": row[6] or "",
                "passwordExpiresAt": _format_date(row[7]),
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def get_account_guide_number(
    connection: Any, audit_number: int, account_number: int
) -> int | None:
    """Recupera a guia da conta quando a tela foi aberta sem a linha W em memória."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT nr_seq_guia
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
