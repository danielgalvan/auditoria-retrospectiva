"""Adaptador do relatório de intercâmbio persistido por INTERFACE_INTERCAMBIO_PCK."""

import json
from datetime import date, datetime
from typing import Any

import oracledb


INTERCHANGE_REPORT_INT_FIELDS = (
    "NR_SEQ_GRUPO_MEMBRO_MED", "IE_PROCED_PRINC_AUT", "DS_PROCED_PRINC_AUT", "DT_PROCED_PRINC_AUT", "IE_ALT_PROCED_ATEND", "DS_ALT_PROCED_ATEND", "DT_ALT_PROCED_ATEND", "IE_QUIMIO_DIFERENTE_UTIL", "DS_QUIMIO_DIFERENTE_UTIL", "DT_QUIMIO_DIFERENTE_UTIL", "IE_ALT_CIRURGICO_ADIC_PROC", "DS_ALT_CIRURGICO_ADIC_PROC", "DT_ALT_CIRURGICO_ADIC_PROC", "IE_ALT_CIRURGICO_EXC_PROC", "DS_ALT_CIRURGICO_EXC_PROC", "DT_ALT_CIRURGICO_EXC_PROC", "IE_ALT_CIRURGICO_MOD_TEC", "DS_ALT_CIRURGICO_MOD_TEC", "DT_ALT_CIRURGICO_MOD_TEC", "IE_ALT_CIRURGICO_ADIC_OPME", "DS_ALT_CIRURGICO_ADIC_OPME", "DT_ALT_CIRURGICO_ADIC_OPME", "IE_ALT_CIRURGICO_EXC_OPME", "DS_ALT_CIRURGICO_EXC_OPME", "DT_ALT_CIRURGICO_EXC_OPME", "DS_INDICACAO_CLINICA", "DS_EVOLUCAO_CLINICA", "DS_JUSTIFICATIVA", "IE_ANTIBIOTICO", "DS_ANTIBIOTICO", "DS_ANTIBIOTICO_POSOLOGIA", "IE_ANTIFUNGICO", "DS_ANTIFUNGICO", "DS_ANTIFUNGICO_POSOLOGIA", "IE_IMUNOBIOLOGICO", "DS_IMUNOBIOLOGICO", "DS_IMUNOBIO_POSOLOGIA", "IE_SANGUE", "DS_SANGUE", "DS_SANGUE_POSOLOGIA", "IE_OPME_PROC", "DS_OPME_PROC", "DS_OPME_PROC_POSOLOGIA", "IE_NUTRICAO_PROC", "DS_NUTRICAO_PROC", "DS_NUTRICAO_PROC_POSOLOGIA", "IE_TERAPIA_RENAL", "DS_TERAPIA_RENAL", "DS_TERAPIA_RENAL_POSOLOGIA", "IE_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC_POSOLOGIA", "IE_GASOTERAPIA", "DS_GASOTERAPIA", "DS_GASOTERAPIA_POSOLOGIA", "IE_ANATOMOPATOLOGICO", "DS_ANATOMOPATOLOGICO", "DS_ANATOMOP_POSOLOGIA", "IE_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER_POSOLOGIA", "DS_ACAO_AUDITORIA",
)


def _datetime(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%dT%H:%M") if value else ""


def _date(value: date | None) -> str:
    return value.strftime("%Y-%m-%d") if value else ""


def _map_details(row: tuple[Any, ...] | None) -> dict[str, Any]:
    mapped = {}
    for field, value in zip(INTERCHANGE_REPORT_INT_FIELDS, row or (), strict=False):
        if value is None:
            continue
        mapped[field] = ("yes" if value == "S" else "no") if field.startswith("IE_") and value in {"S", "N"} else _date(value) if field.startswith("DT_") else str(value)
    return mapped


def get_interchange_report_interface(connection: Any, nr_seq_analise: int, nr_seq_conta: int) -> dict[str, Any] | None:
    cursor = connection.cursor()
    try:
        header_ref = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO", [nr_seq_analise, nr_seq_conta, header_ref])
        header_cursor = header_ref.getvalue()
        row = header_cursor.fetchone()
        header_cursor.close()
        if row is None:
            return None
        report_id, partial, start, end, patient, requirement, beneficiary, admission, discharge, age, detail_id = row
        procedures_ref = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_INTERCAMBIO_PCK.OBTER_PROCEDIMENTOS", [report_id, procedures_ref])
        procedures_cursor = procedures_ref.getvalue()
        procedures = [{"id": str(item[0]), "originCode": str(item[1] or ""), "code": str(item[2] or ""), "description": str(item[3] or "").strip(), "performedAt": _date(item[4])} for item in procedures_cursor.fetchall()]
        procedures_cursor.close()
        details = {}
        if detail_id:
            details_ref = cursor.var(oracledb.CURSOR)
            cursor.callproc("INTERFACE_INTERCAMBIO_PCK.OBTER_DETALHES", [detail_id, details_ref])
            details_cursor = details_ref.getvalue()
            details = _map_details(details_cursor.fetchone())
            details_cursor.close()
        return {"reportId": str(report_id), "partialAccount": partial == "S", "periodStart": _datetime(start), "periodEnd": _datetime(end), "patientName": str(patient or "").strip(), "requirementNumber": str(requirement or ""), "beneficiaryCode": str(beneficiary or ""), "admissionAt": _datetime(admission), "dischargeAt": _datetime(discharge), "patientAge": str(age or "").strip(), "procedures": procedures, "details": details}
    finally:
        cursor.close()


def save_interchange_report_interface(connection: Any, nr_seq_analise: int, data: dict[str, Any], nm_usuario: str) -> dict[str, Any]:
    cursor = connection.cursor()
    try:
        report_id = cursor.var(oracledb.NUMBER)
        cursor.callproc("INTERFACE_INTERCAMBIO_PCK.SALVAR_RELATORIO", [nr_seq_analise, json.dumps(data, default=str), nm_usuario, report_id])
        connection.commit()
        return get_interchange_report_interface(connection, nr_seq_analise, data["nr_seq_conta"]) or {}
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def delete_interchange_report_interface(connection: Any, nr_seq_analise: int, nr_seq_conta: int) -> bool:
    cursor = connection.cursor()
    try:
        deleted = cursor.var(str, size=1)
        cursor.callproc("INTERFACE_INTERCAMBIO_PCK.EXCLUIR_RELATORIO", [nr_seq_analise, nr_seq_conta, deleted])
        connection.commit()
        return deleted.getvalue() == "S"
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
