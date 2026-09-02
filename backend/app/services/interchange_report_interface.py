"""Persistência do cabeçalho do relatório de intercâmbio na interface."""

from datetime import datetime
from typing import Any


INTERCHANGE_REPORT_INTERFACE_SELECT_SQL = """
    SELECT
        nr_sequencia,
        ie_conta_parcial,
        dt_periodo_inicio,
        dt_periodo_fim,
        nm_beneficiario,
        nr_requisicao,
        cd_beneficiario,
        dt_internacao,
        dt_alta,
        ds_idade
    FROM interface_rel_intercambio
    WHERE nr_seq_analise = :nr_seq_analise
      AND nr_seq_conta = :nr_seq_conta
"""


INTERCHANGE_REPORT_INTERFACE_UPDATE_SQL = """
    UPDATE interface_rel_intercambio
    SET ie_conta_parcial = :ie_conta_parcial,
        dt_periodo_inicio = :dt_periodo_inicio,
        dt_periodo_fim = :dt_periodo_fim,
        nm_beneficiario = :nm_beneficiario,
        nr_requisicao = :nr_requisicao,
        cd_beneficiario = :cd_beneficiario,
        dt_internacao = :dt_internacao,
        dt_alta = :dt_alta,
        ds_idade = :ds_idade,
        ie_situacao = 'S',
        nm_usuario = :nm_usuario,
        dt_atualizacao = SYSDATE
    WHERE nr_sequencia = :nr_sequencia
"""


INTERCHANGE_REPORT_INTERFACE_INSERT_SQL = """
    INSERT INTO interface_rel_intercambio (
        nr_sequencia,
        nr_seq_analise,
        nr_seq_conta,
        nr_seq_rel_aud_int,
        ie_conta_parcial,
        dt_periodo_inicio,
        dt_periodo_fim,
        nm_beneficiario,
        nr_requisicao,
        cd_beneficiario,
        dt_internacao,
        dt_alta,
        ds_idade,
        ie_situacao,
        nm_usuario,
        dt_criacao,
        dt_atualizacao
    ) VALUES (
        :nr_sequencia,
        :nr_seq_analise,
        :nr_seq_conta,
        NULL,
        :ie_conta_parcial,
        :dt_periodo_inicio,
        :dt_periodo_fim,
        :nm_beneficiario,
        :nr_requisicao,
        :cd_beneficiario,
        :dt_internacao,
        :dt_alta,
        :ds_idade,
        'S',
        :nm_usuario,
        SYSDATE,
        SYSDATE
    )
"""


INTERCHANGE_REPORT_INTERFACE_DELETE_SQL = """
    DELETE FROM interface_rel_intercambio
    WHERE nr_seq_analise = :nr_seq_analise
      AND nr_seq_conta = :nr_seq_conta
"""


def _format_datetime(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%dT%H:%M") if value else ""


def _as_text(value: Any) -> str:
    return str(value or "").strip()


def _map_header(row: tuple[Any, ...]) -> dict[str, Any]:
    (
        report_id,
        partial_account,
        period_start,
        period_end,
        patient_name,
        requirement_number,
        beneficiary_code,
        admission_at,
        discharge_at,
        patient_age,
    ) = row
    return {
        "reportId": str(report_id),
        "partialAccount": partial_account == "S",
        "periodStart": _format_datetime(period_start),
        "periodEnd": _format_datetime(period_end),
        "patientName": _as_text(patient_name),
        "requirementNumber": _as_text(requirement_number),
        "beneficiaryCode": _as_text(beneficiary_code),
        "admissionAt": _format_datetime(admission_at),
        "dischargeAt": _format_datetime(discharge_at),
        "patientAge": _as_text(patient_age),
        "procedures": [],
    }


def get_interchange_report_interface(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            INTERCHANGE_REPORT_INTERFACE_SELECT_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_conta": nr_seq_conta},
        )
        row = cursor.fetchone()
        return _map_header(row) if row else None
    finally:
        cursor.close()


def save_interchange_report_interface(
    connection: Any,
    nr_seq_analise: int,
    data: dict[str, Any],
    nm_usuario: str,
) -> dict[str, Any]:
    nr_seq_conta = data["nr_seq_conta"]
    cursor = connection.cursor()
    try:
        cursor.execute(
            INTERCHANGE_REPORT_INTERFACE_SELECT_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_conta": nr_seq_conta},
        )
        existing = cursor.fetchone()
        parameters = {
            **data,
            "nr_seq_analise": nr_seq_analise,
            "ie_conta_parcial": "S" if data["ie_conta_parcial"] else "N",
            "nm_usuario": nm_usuario,
        }

        if existing:
            update_parameters = {
                "nr_sequencia": existing[0],
                "ie_conta_parcial": parameters["ie_conta_parcial"],
                "dt_periodo_inicio": parameters["dt_periodo_inicio"],
                "dt_periodo_fim": parameters["dt_periodo_fim"],
                "nm_beneficiario": parameters["nm_beneficiario"],
                "nr_requisicao": parameters["nr_requisicao"],
                "cd_beneficiario": parameters["cd_beneficiario"],
                "dt_internacao": parameters["dt_internacao"],
                "dt_alta": parameters["dt_alta"],
                "ds_idade": parameters["ds_idade"],
                "nm_usuario": parameters["nm_usuario"],
            }
            cursor.execute(INTERCHANGE_REPORT_INTERFACE_UPDATE_SQL, update_parameters)
        else:
            cursor.execute("SELECT interface_rel_intercambio_seq.NEXTVAL FROM dual")
            parameters["nr_sequencia"] = cursor.fetchone()[0]
            cursor.execute(INTERCHANGE_REPORT_INTERFACE_INSERT_SQL, parameters)

        connection.commit()
        return get_interchange_report_interface(connection, nr_seq_analise, nr_seq_conta) or {}
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def delete_interchange_report_interface(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
) -> bool:
    cursor = connection.cursor()
    try:
        cursor.execute(
            INTERCHANGE_REPORT_INTERFACE_DELETE_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_conta": nr_seq_conta},
        )
        deleted = cursor.rowcount > 0
        connection.commit()
        return deleted
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
