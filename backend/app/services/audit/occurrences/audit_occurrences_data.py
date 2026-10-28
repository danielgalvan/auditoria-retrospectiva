"""Carga das glosas e ocorrências temporárias da conta em auditoria."""

from typing import Any
import oracledb

from app.database.oracle_cursor import cursor_column_names, cursor_rows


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
    """Materializa ocorrências da conta ou do item com sua relação pai preservada."""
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
                "id": str(row[0] or "").strip(),
                "active": str(row[1] or "").strip().upper() == "A",
                "status": str(row[2] or "Não informado").strip(),
                "description": str(row[3] or "").strip(),
                "type": str(row[4] or "").strip() if len(row) > 4 else "",
                "code": str(row[5] or "").strip() if len(row) > 5 else "",
                "procedureAccountId": str(row[6])
                if len(row) > 6 and row[6] is not None
                else None,
                "materialAccountId": str(row[7])
                if len(row) > 7 and row[7] is not None
                else None,
                "procedureParticipantId": str(row[8])
                if len(row) > 8 and row[8] is not None
                else None,
            }
            for row in source.fetchall()
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()


def get_audit_item_opinions(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta_proc: int | None = None,
    nr_seq_conta_mat: int | None = None,
    nr_seq_proc_partic: int | None = None,
) -> list[dict[str, Any]]:
    """Lê os pareceres vinculados diretamente ao item, sem incluir os da conta."""
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PARECERES_ITEM",
            [
                nr_seq_analise,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
                result,
            ],
        )
        source = result.getvalue()
        return [
            {
                "opinion": _oracle_text(row[0]),
                "group": _oracle_text(row[1]),
                "auditor": _oracle_text(row[2]),
                "createdAt": row[3],
            }
            for row in source.fetchall()
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_audit_item_history(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta_proc: int | None = None,
    nr_seq_conta_mat: int | None = None,
    nr_seq_proc_partic: int | None = None,
) -> list[dict[str, Any]]:
    """Lê o histórico Tasy diretamente associado ao item da conta em auditoria."""
    item_references = (
        ("nr_seq_conta_proc", nr_seq_conta_proc),
        ("nr_seq_conta_mat", nr_seq_conta_mat),
        ("nr_seq_proc_partic", nr_seq_proc_partic),
    )
    selected_references = [
        (column, value) for column, value in item_references if value is not None
    ]
    if len(selected_references) != 1:
        raise ValueError(
            "Informe exatamente um identificador de procedimento, material ou participante."
        )

    item_column, item_sequence = selected_references[0]
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            SELECT SUBSTR(obter_valor_dominio(3870, a.ie_tipo_historico), 1, 255) ds_tipo_historico,
                   a.dt_atualizacao,
                   a.nm_usuario,
                   SUBSTR(pls_obter_nome_grupo_auditor(a.nr_seq_grupo), 1, 255) ds_grupo,
                   SUBSTR(a.ds_observacao, 1, 255) ds_obs,
                   a.nr_sequencia,
                   a.ds_observacao,
                   SUBSTR(DECODE(a.ie_tipo_item,
                                 'P', 'Procedimento',
                                 'M', 'Material',
                                 '', DECODE(a.nr_seq_ocorrencia, '', 'Glosa', 'Ocorrência')),
                          1, 255) ds_tipo_item
              FROM pls_hist_analise_conta a
             WHERE a.nr_seq_analise = :nr_seq_analise
               AND a.{item_column} = :nr_seq_item
             ORDER BY a.dt_atualizacao DESC,
                      a.nr_sequencia ASC
            """,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_item": item_sequence},
        )
        columns = cursor_column_names(cursor)
        return [
            {
                "historyType": _oracle_text(row.get("ds_tipo_historico")).strip(),
                "updatedAt": row.get("dt_atualizacao"),
                "username": _oracle_text(row.get("nm_usuario")).strip(),
                "group": _oracle_text(row.get("ds_grupo")).strip(),
                "summary": _oracle_text(row.get("ds_obs")).strip(),
                "observation": _oracle_text(row.get("ds_observacao")).strip(),
                "sequence": str(row.get("nr_sequencia") or ""),
                "itemType": _oracle_text(row.get("ds_tipo_item")).strip(),
            }
            for row in cursor_rows(cursor, columns)
        ]
    finally:
        cursor.close()


def get_audit_account_opinions(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> list[dict[str, Any]]:
    """Lê os pareceres vinculados à conta, sem incluir pareceres de itens."""
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PARECERES_CONTA",
            [nr_seq_analise, nr_seq_conta, result],
        )
        source = result.getvalue()
        return [
            {
                "opinion": _oracle_text(row[0]),
                "group": _oracle_text(row[1]),
                "auditor": _oracle_text(row[2]),
                "createdAt": row[3],
            }
            for row in source.fetchall()
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_audit_occurrence_observation(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int, nr_sequencia: int
) -> dict[str, str] | None:
    """Carrega observação e documentação do cliente da glosa/ocorrência selecionada."""
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_OBSERVACAO_GLOSA_OCORRENCIA",
            [nr_seq_analise, nr_seq_conta, nr_sequencia, result],
        )
        source = result.getvalue()
        row = source.fetchone()
        if row is None:
            return None
        return {
            "observation": _oracle_text(row[0]),
            "clientDocumentation": _oracle_text(row[1]),
        }
    finally:
        if source is not None:
            source.close()
        cursor.close()


def _oracle_text(value: Any) -> str:
    if value is None:
        return ""
    if hasattr(value, "read"):
        value = value.read()
    return str(value)


def update_audit_occurrence_status(
    connection: Any,
    nr_sequencia: int,
    active: bool,
    username: str,
    nr_seq_analise: int,
) -> None:
    """Altera a situação da ocorrência pela rotina nativa, com regras Tasy preservadas."""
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
    """Executa a sequência Tasy de situação, glosa e recomposição do item."""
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
    """Executa a sequência Tasy de liberar item e retorna a transação atualizada."""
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
