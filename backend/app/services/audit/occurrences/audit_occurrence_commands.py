"""Ações de ativação, glosa e liberação de ocorrências da auditoria."""

from typing import Any


def activate_audit_occurrences(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    nr_seq_grupo_atual: int | None,
    username: str,
    nr_seq_conta_proc: int | None = None,
    nr_seq_conta_mat: int | None = None,
    nr_seq_proc_partic: int | None = None,
    ie_glosando_item: str | None = None,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.ATIVAR_OCORRENCIAS",
            [
                nr_seq_analise,
                nr_seq_conta,
                nr_seq_grupo_atual,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
                ie_glosando_item,
                username,
            ],
        )
    finally:
        cursor.close()


def update_audit_occurrence_status(
    connection: Any,
    nr_sequencia: int,
    active: bool,
    username: str,
    nr_seq_analise: int,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.ALTERAR_SITUACAO_OCORRENCIA",
            [nr_sequencia, "S" if active else "N", username, nr_seq_analise],
        )
    finally:
        cursor.close()


def gloss_audit_occurrence(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    nr_seq_grupo_atual: int | None,
    nr_seq_w_item: int,
    nr_seq_mot_liberacao: int,
    ds_parecer: str,
    nr_seq_conta_proc: int | None,
    nr_seq_conta_mat: int | None,
    nr_seq_proc_partic: int | None,
    cd_estabelecimento: int,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.GLOSAR_OCORRENCIA",
            [
                nr_seq_analise,
                nr_seq_conta,
                nr_seq_grupo_atual,
                nr_seq_w_item,
                nr_seq_mot_liberacao,
                ds_parecer,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
                cd_estabelecimento,
                username,
            ],
        )
    finally:
        cursor.close()


def release_audit_occurrence(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    nr_seq_grupo_atual: int | None,
    nr_seq_w_item: int,
    nr_seq_mot_liberacao: int,
    ds_observacao: str,
    nr_id_transacao: int,
    nr_seq_conta_proc: int | None,
    nr_seq_conta_mat: int | None,
    nr_seq_proc_partic: int | None,
    cd_estabelecimento: int,
    username: str,
) -> int:
    cursor = connection.cursor()
    transaction = cursor.var(int)
    transaction.setvalue(0, nr_id_transacao)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.LIBERAR_OCORRENCIA",
            [
                nr_seq_analise,
                nr_seq_conta,
                nr_seq_grupo_atual,
                nr_seq_w_item,
                nr_seq_mot_liberacao,
                ds_observacao,
                transaction,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
                cd_estabelecimento,
                username,
            ],
        )
        return int(transaction.getvalue() or nr_id_transacao)
    finally:
        cursor.close()
