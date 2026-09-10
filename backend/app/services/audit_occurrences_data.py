"""Carga das glosas e ocorrências temporárias da conta em auditoria."""

from typing import Any


AUDIT_OCCURRENCES_SQL = """
    SELECT
        ds_status,
        ds_glosa_ocorrencia
    FROM w_pls_analise_glosa_ocor
    WHERE nr_seq_conta = :nr_seq_conta
      AND nr_seq_analise = :nr_seq_analise
    ORDER BY nr_sequencia DESC
"""


def activate_audit_occurrences(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    username: str,
) -> None:
    """Materializa as ocorrências e glosas da conta na tabela temporária Tasy."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "pls_gerar_w_analise_glosa_ocor",
            [
                nr_seq_analise,
                nr_seq_conta,
                None,
                None,
                None,
                None,
                None,
                username,
            ],
        )
    finally:
        cursor.close()


def get_audit_occurrences(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> list[dict[str, str]]:
    """Lê a lista resumida que a tela de ocorrências apresenta."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            AUDIT_OCCURRENCES_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_conta": nr_seq_conta},
        )
        return [
            {
                "status": str(row[0] or "Não informado").strip(),
                "description": str(row[1] or "").strip(),
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()
