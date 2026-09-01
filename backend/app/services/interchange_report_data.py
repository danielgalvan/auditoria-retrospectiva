"""Consulta os procedimentos disponíveis para o Relatório de Intercâmbio."""

from datetime import datetime
from typing import Any


INTERCHANGE_REPORT_DATA_SQL = """
    SELECT
        a.cd_procedimento,
        (
            SELECT MAX(b.ds_procedimento)
            FROM procedimento b
            WHERE b.cd_procedimento = a.cd_procedimento
              AND b.ie_origem_proced = a.ie_origem_proced
        ) AS ds_procedimento,
        a.dt_procedimento,
        a.nr_seq_maximo,
        a.nr_sequencia,
        a.dt_atualizacao,
        a.nm_usuario,
        a.dt_atualizacao_nrec,
        a.nm_usuario_nrec,
        a.nr_seq_analise,
        a.ie_origem_proced,
        a.ds_timezone
    FROM w_pls_analise_rel_aud_proc a
    WHERE a.nr_seq_analise = :nr_seq_analise
    ORDER BY a.dt_procedimento, a.nr_sequencia
"""


DELETE_INTERCHANGE_REPORT_DATA_SQL = """
    DELETE FROM w_pls_analise_rel_aud_proc
    WHERE nr_sequencia = :nr_sequencia
      AND nr_seq_analise = :nr_seq_analise
"""


def _format_date(value: Any) -> str:
    return value.strftime("%d/%m/%Y") if isinstance(value, datetime) else str(value or "N/A")


def _format_value(value: Any) -> str:
    return str(value) if value is not None else "N/A"


def get_interchange_report_data(connection: Any, nr_seq_analise: int) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(INTERCHANGE_REPORT_DATA_SQL, {"nr_seq_analise": nr_seq_analise})
        return [
            {
                "procedureCode": _format_value(row[0]),
                "procedureDescription": _format_value(row[1]),
                "procedureDate": _format_date(row[2]),
                "maximumSequence": _format_value(row[3]),
                "sequence": _format_value(row[4]),
                "updatedAt": _format_date(row[5]),
                "username": _format_value(row[6]),
                "nrecUpdatedAt": _format_date(row[7]),
                "nrecUsername": _format_value(row[8]),
                "auditNumber": _format_value(row[9]),
                "procedureOrigin": _format_value(row[10]),
                "timezone": _format_value(row[11]),
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def delete_interchange_report_data(
    connection: Any,
    nr_seq_analise: int,
    nr_sequencia: int,
) -> bool:
    """Exclui o procedimento do relatório apenas dentro da auditoria informada."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            DELETE_INTERCHANGE_REPORT_DATA_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_sequencia": nr_sequencia},
        )
        if cursor.rowcount != 1:
            return False
        connection.commit()
        return True
    finally:
        cursor.close()
