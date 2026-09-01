"""Consulta os dados de procedimentos autorizados e realizados do relatório."""

from datetime import date, datetime
from typing import Any


INTERCHANGE_AUTHORIZED_PROCEDURES_SQL = """
    SELECT
        ie_proced_princ_aut, ds_proced_princ_aut, dt_proced_princ_aut, hr_proced_princ_aut,
        ie_alt_proced_atend, ds_alt_proced_atend, dt_alt_proced_atend, hr_alt_proced_atend,
        ie_quimio_diferente_util, ds_quimio_diferente_util, dt_quimio_diferente_util, hr_quimio_diferente_util,
        ie_alt_cirurgico_adic_proc, ds_alt_cirurgico_adic_proc, dt_alt_cirurgico_adic_proc, hr_alt_cirurgico_adic_proc,
        ie_alt_cirurgico_exc_proc, ds_alt_cirurgico_exc_proc, dt_alt_cirurgico_exc_proc, hr_alt_cirurgico_exc_proc,
        ie_alt_cirurgico_mod_tec, ds_alt_cirurgico_mod_tec, dt_alt_cirurgico_mod_tec, hr_alt_cirurgico_mod_tec,
        ie_alt_cirurgico_adic_opme, ds_alt_cirurgico_adic_opme, dt_alt_cirurgico_adic_opme, hr_alt_cirurgico_adic_opme,
        ie_alt_cirurgico_exc_opme, ds_alt_cirurgico_exc_opme, dt_alt_cirurgico_exc_opme, hr_alt_cirurgico_exc_opme,
        ds_indicacao_clinica, ds_evolucao_clinica, ds_justificativa,
        ie_antibiotico, ds_antibiotico, ds_antibiotico_posologia,
        ie_antifungico, ds_antifungico, ds_antifungico_posologia,
        ie_imunobiologico, ds_imunobiologico, ds_imunobio_posologia,
        ie_sangue, ds_sangue, ds_sangue_posologia,
        ie_opme_proc, ds_opme_proc, ds_opme_proc_posologia,
        ie_nutricao_proc, ds_nutricao_proc, ds_nutricao_proc_posologia,
        ie_terapia_renal, ds_terapia_renal, ds_terapia_renal_posologia,
        ie_curativo_espec, ds_curativo_espec, ds_curativo_espec_posologia,
        ie_gasoterapia, ds_gasoterapia, ds_gasoterapia_posologia,
        ie_anatomopatologico, ds_anatomopatologico, ds_anatomop_posologia,
        ie_oxigenio_hiper, ds_oxigenio_hiper, ds_oxigenio_hiper_posologia,
        ds_acao_auditoria, ds_observacao,
        nr_seq_grupo_membro_med, nr_seq_grupo_membro_enf,
        nm_usuario, nm_usuario_nrec, nr_seq_analise, nr_sequencia,
        cd_procedimento, dt_procedimento, dt_atualizacao, dt_atualizacao_nrec, ds_timezone
    FROM w_pls_analise_rel_aud_int a
    WHERE a.nr_seq_analise = :nr_seq_analise
    ORDER BY a.nr_sequencia
"""


def _format_value(value: Any) -> str:
    if value is None:
        return "N/A"
    if isinstance(value, datetime):
        return value.strftime("%d/%m/%Y %H:%M")
    if isinstance(value, date):
        return value.strftime("%d/%m/%Y")
    return str(value)


def _label(column: str) -> str:
    return column.replace("_", " ").title()


def get_interchange_authorized_procedures_data(
    connection: Any,
    nr_seq_analise: int,
) -> dict[str, list[dict[str, str]]]:
    cursor = connection.cursor()
    try:
        cursor.execute(INTERCHANGE_AUTHORIZED_PROCEDURES_SQL, {"nr_seq_analise": nr_seq_analise})
        keys = [column[0].lower() for column in cursor.description]
        columns = [{"key": key, "label": _label(column[0])} for key, column in zip(keys, cursor.description)]
        return {
            "columns": columns,
            "items": [
                {key: _format_value(value) for key, value in zip(keys, row)}
                for row in cursor.fetchall()
            ],
        }
    finally:
        cursor.close()
