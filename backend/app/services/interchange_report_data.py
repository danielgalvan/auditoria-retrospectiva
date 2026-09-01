"""Consulta os procedimentos disponíveis para o Relatório de Intercâmbio."""

from datetime import date, datetime
from typing import Any


INTERCHANGE_REPORT_SELECT_SQL = """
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
"""


INTERCHANGE_REPORT_DATA_SQL = INTERCHANGE_REPORT_SELECT_SQL + """
    WHERE a.nr_seq_analise = :nr_seq_analise
    ORDER BY a.dt_procedimento, a.nr_sequencia
"""


DELETE_INTERCHANGE_REPORT_DATA_SQL = """
    DELETE FROM w_pls_analise_rel_aud_proc
    WHERE nr_sequencia = :nr_sequencia
      AND nr_seq_analise = :nr_seq_analise
"""


INTERCHANGE_REPORT_DETAIL_SQL = INTERCHANGE_REPORT_SELECT_SQL + """
    WHERE a.nr_seq_analise = :nr_seq_analise
      AND a.nr_sequencia = :nr_sequencia
"""


UPDATE_INTERCHANGE_REPORT_DATA_SQL = """
    UPDATE w_pls_analise_rel_aud_proc
       SET ie_origem_proced = :ie_origem_proced,
           cd_procedimento = :cd_procedimento,
           dt_procedimento = :dt_procedimento,
           nm_usuario = :nm_usuario,
           dt_atualizacao = SYSDATE
     WHERE nr_seq_analise = :nr_seq_analise
       AND nr_sequencia = :nr_sequencia
"""


INTERCHANGE_REPORT_SEQUENCE_SQL = """
    SELECT w_pls_analise_rel_aud_proc_seq.NEXTVAL
    FROM dual
"""


INSERT_INTERCHANGE_REPORT_DATA_SQL = """
    INSERT INTO w_pls_analise_rel_aud_proc (
        nr_sequencia,
        dt_atualizacao,
        nm_usuario,
        dt_atualizacao_nrec,
        nm_usuario_nrec,
        nr_seq_analise,
        cd_procedimento,
        ie_origem_proced,
        dt_procedimento,
        ds_timezone
    ) VALUES (
        :nr_sequencia,
        SYSDATE,
        :nm_usuario,
        SYSDATE,
        :nm_usuario,
        :nr_seq_analise,
        :cd_procedimento,
        :ie_origem_proced,
        :dt_procedimento,
        'America/Sao_Paulo'
    )
"""


def _format_date(value: Any) -> str:
    return value.strftime("%d/%m/%Y") if isinstance(value, datetime) else str(value or "N/A")


def _format_value(value: Any) -> str:
    return str(value) if value is not None else "N/A"


def _build_item(row: tuple[Any, ...]) -> dict[str, str]:
    return {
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


def get_interchange_report_data(connection: Any, nr_seq_analise: int) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(INTERCHANGE_REPORT_DATA_SQL, {"nr_seq_analise": nr_seq_analise})
        return [
            _build_item(row)
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def get_interchange_report_detail(
    connection: Any,
    nr_seq_analise: int,
    nr_sequencia: int,
) -> dict[str, str] | None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            INTERCHANGE_REPORT_DETAIL_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_sequencia": nr_sequencia},
        )
        row = cursor.fetchone()
        return _build_item(row) if row else None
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


def update_interchange_report_data(
    connection: Any,
    nr_seq_analise: int,
    nr_sequencia: int,
    ie_origem_proced: str,
    cd_procedimento: str,
    dt_procedimento: date | None,
    nm_usuario: str,
) -> bool:
    cursor = connection.cursor()
    try:
        cursor.execute(
            UPDATE_INTERCHANGE_REPORT_DATA_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_sequencia": nr_sequencia,
                "ie_origem_proced": ie_origem_proced,
                "cd_procedimento": cd_procedimento,
                "dt_procedimento": dt_procedimento,
                "nm_usuario": nm_usuario,
            },
        )
        if cursor.rowcount != 1:
            return False
        connection.commit()
        return True
    finally:
        cursor.close()


def create_interchange_report_data(
    connection: Any,
    nr_seq_analise: int,
    ie_origem_proced: str,
    cd_procedimento: str,
    dt_procedimento: date | None,
    nm_usuario: str,
) -> int:
    cursor = connection.cursor()
    try:
        cursor.execute(INTERCHANGE_REPORT_SEQUENCE_SQL)
        nr_sequencia = cursor.fetchone()[0]
        cursor.execute(
            INSERT_INTERCHANGE_REPORT_DATA_SQL,
            {
                "nr_sequencia": nr_sequencia,
                "nr_seq_analise": nr_seq_analise,
                "ie_origem_proced": ie_origem_proced,
                "cd_procedimento": cd_procedimento,
                "dt_procedimento": dt_procedimento,
                "nm_usuario": nm_usuario,
            },
        )
        connection.commit()
        return int(nr_sequencia)
    finally:
        cursor.close()
