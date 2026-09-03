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
        ds_idade,
        nr_seq_rel_aud_int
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

INTERCHANGE_REPORT_INTERFACE_UPDATE_INT_REF_SQL = """
    UPDATE interface_rel_intercambio
    SET nr_seq_rel_aud_int = :nr_seq_rel_aud_int,
        dt_atualizacao = SYSDATE,
        nm_usuario = :nm_usuario
    WHERE nr_sequencia = :nr_seq_relatorio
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


INTERCHANGE_REPORT_INTERFACE_PROCEDURES_SQL = """
    SELECT
        rel_proc.nr_seq_rel_aud_proc,
        proc.ie_origem_proced,
        proc.cd_procedimento,
        SUBSTR(procedimento.ds_procedimento, 1, 255) AS ds_procedimento,
        proc.dt_procedimento
    FROM interface_rel_intercambio_proc rel_proc
    JOIN w_pls_analise_rel_aud_proc proc
        ON proc.nr_sequencia = rel_proc.nr_seq_rel_aud_proc
    LEFT JOIN procedimento
        ON procedimento.ie_origem_proced = proc.ie_origem_proced
       AND procedimento.cd_procedimento = proc.cd_procedimento
    WHERE rel_proc.nr_seq_relatorio = :nr_seq_relatorio
    ORDER BY proc.nr_sequencia
"""


INTERCHANGE_REPORT_INTERFACE_LINKED_PROCEDURE_IDS_SQL = """
    SELECT nr_seq_rel_aud_proc
    FROM interface_rel_intercambio_proc
    WHERE nr_seq_relatorio = :nr_seq_relatorio
"""


INTERCHANGE_REPORT_INTERFACE_DELETE_PROCEDURE_LINKS_SQL = """
    DELETE FROM interface_rel_intercambio_proc
    WHERE nr_seq_relatorio = :nr_seq_relatorio
"""


INTERCHANGE_REPORT_INTERFACE_DELETE_TASY_PROCEDURE_SQL = """
    DELETE FROM w_pls_analise_rel_aud_proc
    WHERE nr_sequencia = :nr_sequencia
"""


INTERCHANGE_REPORT_INTERFACE_INSERT_TASY_PROCEDURE_SQL = """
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
        nr_seq_maximo,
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
        NULL,
        'America/Sao_Paulo'
    )
"""


INTERCHANGE_REPORT_INTERFACE_INSERT_PROCEDURE_LINK_SQL = """
    INSERT INTO interface_rel_intercambio_proc (
        nr_sequencia,
        nr_seq_relatorio,
        nr_seq_rel_aud_proc,
        nm_usuario,
        dt_criacao,
        dt_atualizacao
    ) VALUES (
        int_rel_intercambio_proc_seq.NEXTVAL,
        :nr_seq_relatorio,
        :nr_seq_rel_aud_proc,
        :nm_usuario,
        SYSDATE,
        SYSDATE
    )
"""

INTERCHANGE_REPORT_INT_FIELDS = (
    "NR_SEQ_GRUPO_MEMBRO_MED", "IE_PROCED_PRINC_AUT", "DS_PROCED_PRINC_AUT", "DT_PROCED_PRINC_AUT",
    "IE_ALT_PROCED_ATEND", "DS_ALT_PROCED_ATEND", "DT_ALT_PROCED_ATEND", "IE_QUIMIO_DIFERENTE_UTIL",
    "DS_QUIMIO_DIFERENTE_UTIL", "DT_QUIMIO_DIFERENTE_UTIL", "IE_ALT_CIRURGICO_ADIC_PROC",
    "DS_ALT_CIRURGICO_ADIC_PROC", "DT_ALT_CIRURGICO_ADIC_PROC", "IE_ALT_CIRURGICO_EXC_PROC",
    "DS_ALT_CIRURGICO_EXC_PROC", "DT_ALT_CIRURGICO_EXC_PROC", "IE_ALT_CIRURGICO_MOD_TEC",
    "DS_ALT_CIRURGICO_MOD_TEC", "DT_ALT_CIRURGICO_MOD_TEC", "IE_ALT_CIRURGICO_ADIC_OPME",
    "DS_ALT_CIRURGICO_ADIC_OPME", "DT_ALT_CIRURGICO_ADIC_OPME", "IE_ALT_CIRURGICO_EXC_OPME",
    "DS_ALT_CIRURGICO_EXC_OPME", "DT_ALT_CIRURGICO_EXC_OPME", "DS_INDICACAO_CLINICA",
    "DS_EVOLUCAO_CLINICA", "DS_JUSTIFICATIVA", "IE_ANTIBIOTICO", "DS_ANTIBIOTICO",
    "DS_ANTIBIOTICO_POSOLOGIA", "IE_ANTIFUNGICO", "DS_ANTIFUNGICO", "DS_ANTIFUNGICO_POSOLOGIA",
    "IE_IMUNOBIOLOGICO", "DS_IMUNOBIOLOGICO", "DS_IMUNOBIO_POSOLOGIA", "IE_SANGUE", "DS_SANGUE",
    "DS_SANGUE_POSOLOGIA", "IE_OPME_PROC", "DS_OPME_PROC", "DS_OPME_PROC_POSOLOGIA", "IE_NUTRICAO_PROC",
    "DS_NUTRICAO_PROC", "DS_NUTRICAO_PROC_POSOLOGIA", "IE_TERAPIA_RENAL", "DS_TERAPIA_RENAL",
    "DS_TERAPIA_RENAL_POSOLOGIA", "IE_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC_POSOLOGIA",
    "IE_GASOTERAPIA", "DS_GASOTERAPIA", "DS_GASOTERAPIA_POSOLOGIA", "IE_ANATOMOPATOLOGICO",
    "DS_ANATOMOPATOLOGICO", "DS_ANATOMOP_POSOLOGIA", "IE_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER",
    "DS_OXIGENIO_HIPER_POSOLOGIA", "DS_ACAO_AUDITORIA",
)

_INT_COLUMNS_SQL = ",\n        ".join(INTERCHANGE_REPORT_INT_FIELDS)
_INT_VALUES_SQL = ",\n        ".join(f":{field.lower()}" for field in INTERCHANGE_REPORT_INT_FIELDS)
_INT_UPDATE_SQL = ",\n        ".join(f"{field} = :{field.lower()}" for field in INTERCHANGE_REPORT_INT_FIELDS)
INTERCHANGE_REPORT_INT_INSERT_SQL = f"""
    INSERT INTO w_pls_analise_rel_aud_int (
        nr_sequencia, dt_atualizacao, nm_usuario, dt_atualizacao_nrec, nm_usuario_nrec,
        nr_seq_analise, {_INT_COLUMNS_SQL}, ds_timezone
    ) VALUES (
        :nr_seq_rel_aud_int, SYSDATE, :nm_usuario, SYSDATE, :nm_usuario,
        :nr_seq_analise, {_INT_VALUES_SQL}, 'America/Sao_Paulo'
    )
"""
INTERCHANGE_REPORT_INT_UPDATE_SQL = f"""
    UPDATE w_pls_analise_rel_aud_int SET
        dt_atualizacao = SYSDATE, nm_usuario = :nm_usuario,
        {_INT_UPDATE_SQL}
    WHERE nr_sequencia = :nr_seq_rel_aud_int
""".replace("\n        ", "\n        ")

INTERCHANGE_REPORT_INTERFACE_DETAILS_SQL = f"""
    SELECT
        {_INT_COLUMNS_SQL}
    FROM w_pls_analise_rel_aud_int
    WHERE nr_sequencia = :nr_seq_rel_aud_int
"""


def _format_datetime(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%dT%H:%M") if value else ""


def _as_text(value: Any) -> str:
    return str(value or "").strip()


def _format_date(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%d") if value else ""


def _map_header(
    row: tuple[Any, ...],
    procedures: list[dict[str, Any]],
    details: dict[str, Any],
) -> dict[str, Any]:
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
        _,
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
        "procedures": procedures,
        "details": details,
    }


def _get_procedures(cursor: Any, nr_seq_relatorio: int) -> list[dict[str, Any]]:
    cursor.execute(
        INTERCHANGE_REPORT_INTERFACE_PROCEDURES_SQL,
        {"nr_seq_relatorio": nr_seq_relatorio},
    )
    return [
        {
            "id": str(nr_sequencia),
            "originCode": str(origin_code or ""),
            "code": str(code or ""),
            "description": _as_text(description),
            "performedAt": _format_date(performed_at),
        }
        for nr_sequencia, origin_code, code, description, performed_at in cursor.fetchall()
    ]


def _get_report_details(cursor: Any, nr_seq_rel_aud_int: int | None) -> dict[str, Any]:
    if not nr_seq_rel_aud_int:
        return {}

    cursor.execute(
        INTERCHANGE_REPORT_INTERFACE_DETAILS_SQL,
        {"nr_seq_rel_aud_int": nr_seq_rel_aud_int},
    )
    row = cursor.fetchone()
    if row is None:
        return {}

    details = {
        field: value
        for field, value in zip(INTERCHANGE_REPORT_INT_FIELDS, row, strict=True)
        if value is not None
    }
    for field, value in details.items():
        if field.startswith("IE_") and value in {"S", "N"}:
            details[field] = "yes" if value == "S" else "no"
        elif field.startswith("DT_"):
            details[field] = _format_date(value)
        elif value is not None:
            details[field] = str(value)
    return details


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
        if row is None:
            return None
        return _map_header(
            row,
            _get_procedures(cursor, row[0]),
            _get_report_details(cursor, row[-1]),
        )
    finally:
        cursor.close()


def _replace_procedures(
    cursor: Any,
    nr_seq_relatorio: int,
    nr_seq_analise: int,
    procedures: list[dict[str, Any]],
    nm_usuario: str,
) -> None:
    cursor.execute(
        INTERCHANGE_REPORT_INTERFACE_LINKED_PROCEDURE_IDS_SQL,
        {"nr_seq_relatorio": nr_seq_relatorio},
    )
    previous_ids = [row[0] for row in cursor.fetchall()]
    cursor.execute(
        INTERCHANGE_REPORT_INTERFACE_DELETE_PROCEDURE_LINKS_SQL,
        {"nr_seq_relatorio": nr_seq_relatorio},
    )
    for nr_sequencia in previous_ids:
        cursor.execute(
            INTERCHANGE_REPORT_INTERFACE_DELETE_TASY_PROCEDURE_SQL,
            {"nr_sequencia": nr_sequencia},
        )
    for procedure in procedures:
        cursor.execute("SELECT w_pls_analise_rel_aud_proc_seq.NEXTVAL FROM dual")
        procedure_id = cursor.fetchone()[0]
        cursor.execute(INTERCHANGE_REPORT_INTERFACE_INSERT_TASY_PROCEDURE_SQL, {
            "nr_sequencia": procedure_id, "nr_seq_analise": nr_seq_analise,
            "ie_origem_proced": procedure["ie_origem_proced"], "cd_procedimento": procedure["cd_procedimento"],
            "dt_procedimento": procedure.get("dt_procedimento"), "nm_usuario": nm_usuario,
        })
        cursor.execute(INTERCHANGE_REPORT_INTERFACE_INSERT_PROCEDURE_LINK_SQL, {
            "nr_seq_relatorio": nr_seq_relatorio, "nr_seq_rel_aud_proc": procedure_id, "nm_usuario": nm_usuario,
        })


def _save_report_details(cursor: Any, report_id: int, analysis: int, details: dict[str, Any], user: str) -> None:
    params = {field.lower(): details.get(field, details.get(field.lower())) for field in INTERCHANGE_REPORT_INT_FIELDS}
    for field in INTERCHANGE_REPORT_INT_FIELDS:
        if field.startswith("IE_") and params[field.lower()] in {"yes", "no"}:
            params[field.lower()] = "S" if params[field.lower()] == "yes" else "N"
        if field.startswith("DT_") and params[field.lower()]:
            params[field.lower()] = datetime.fromisoformat(str(params[field.lower()]))
    params.update({"nr_seq_analise": analysis, "nm_usuario": user, "nr_seq_rel_aud_int": report_id})
    cursor.execute("SELECT nr_seq_rel_aud_int FROM interface_rel_intercambio WHERE nr_sequencia = :nr_seq_relatorio", {"nr_seq_relatorio": report_id})
    existing = cursor.fetchone()[0]
    if existing:
        params["nr_seq_rel_aud_int"] = existing
        update_params = {
            key: params[key]
            for key in ["nr_seq_rel_aud_int", "nm_usuario", *(field.lower() for field in INTERCHANGE_REPORT_INT_FIELDS)]
        }
        cursor.execute(INTERCHANGE_REPORT_INT_UPDATE_SQL, update_params)
        return
    cursor.execute("SELECT w_pls_analise_rel_aud_int_seq.NEXTVAL FROM dual")
    params["nr_seq_rel_aud_int"] = cursor.fetchone()[0]
    cursor.execute(INTERCHANGE_REPORT_INT_INSERT_SQL, params)
    cursor.execute(INTERCHANGE_REPORT_INTERFACE_UPDATE_INT_REF_SQL, {
        "nr_seq_rel_aud_int": params["nr_seq_rel_aud_int"], "nr_seq_relatorio": report_id, "nm_usuario": user,
    })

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
            nr_seq_relatorio = existing[0]
            update_parameters = {
                "nr_sequencia": nr_seq_relatorio,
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
            nr_seq_relatorio = parameters["nr_sequencia"]
            insert_parameters = {
                key: parameters[key]
                for key in (
                    "nr_sequencia",
                    "nr_seq_analise",
                    "nr_seq_conta",
                    "ie_conta_parcial",
                    "dt_periodo_inicio",
                    "dt_periodo_fim",
                    "nm_beneficiario",
                    "nr_requisicao",
                    "cd_beneficiario",
                    "dt_internacao",
                    "dt_alta",
                    "ds_idade",
                    "nm_usuario",
                )
            }
            cursor.execute(INTERCHANGE_REPORT_INTERFACE_INSERT_SQL, insert_parameters)

        if data.get("details"):
            _save_report_details(cursor, nr_seq_relatorio, nr_seq_analise, data["details"], nm_usuario)

        _replace_procedures(
            cursor,
            nr_seq_relatorio,
            nr_seq_analise,
            data.get("procedures", []),
            nm_usuario,
        )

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
            INTERCHANGE_REPORT_INTERFACE_SELECT_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_conta": nr_seq_conta},
        )
        report = cursor.fetchone()
        if report is None:
            return False

        nr_seq_relatorio = report[0]
        cursor.execute(
            "SELECT nr_seq_rel_aud_int FROM interface_rel_intercambio WHERE nr_sequencia = :nr_seq_relatorio",
            {"nr_seq_relatorio": nr_seq_relatorio},
        )
        int_row = cursor.fetchone()
        nr_seq_rel_aud_int = int_row[0] if int_row else None
        cursor.execute(
            INTERCHANGE_REPORT_INTERFACE_LINKED_PROCEDURE_IDS_SQL,
            {"nr_seq_relatorio": nr_seq_relatorio},
        )
        procedure_ids = [row[0] for row in cursor.fetchall()]
        cursor.execute(
            INTERCHANGE_REPORT_INTERFACE_DELETE_PROCEDURE_LINKS_SQL,
            {"nr_seq_relatorio": nr_seq_relatorio},
        )
        for nr_sequencia in procedure_ids:
            cursor.execute(
                INTERCHANGE_REPORT_INTERFACE_DELETE_TASY_PROCEDURE_SQL,
                {"nr_sequencia": nr_sequencia},
            )
        if nr_seq_rel_aud_int:
            cursor.execute(
                "DELETE FROM w_pls_analise_rel_aud_int WHERE nr_sequencia = :nr_sequencia",
                {"nr_sequencia": nr_seq_rel_aud_int},
            )
        cursor.execute(
            INTERCHANGE_REPORT_INTERFACE_DELETE_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_conta": nr_seq_conta},
        )
        connection.commit()
        return True
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
