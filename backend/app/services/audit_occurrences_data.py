"""Carga das glosas e ocorrências temporárias da conta em auditoria."""

from typing import Any
import oracledb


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
    result = cursor.var(oracledb.CURSOR)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_OCORRENCIAS",
            [nr_seq_analise, nr_seq_conta, result],
        )
        source = result.getvalue()
        return [
            {
                "status": str(row[0] or "Não informado").strip(),
                "description": str(row[1] or "").strip(),
            }
            for row in source.fetchall()
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()
