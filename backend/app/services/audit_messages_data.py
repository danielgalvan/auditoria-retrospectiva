"""Consultas das mensagens de auditoria enviadas e recebidas."""

from datetime import date, datetime
from typing import Any

import oracledb


MESSAGE_SQL = {
    "sent": """
        SELECT
            a.nr_sequencia AS sequence,
            a.nr_seq_conta AS account_number,
            a.dt_geracao AS generated_at,
            a.dt_atualizacao AS updated_at,
            a.nr_guia_tiss_prestador AS provider_guide,
            a.nr_guia_tiss_operadora AS operator_guide,
            a.nr_doc_1 AS document_number_1,
            a.nr_doc_2 AS document_number_2,
            a.nr_lote_prestador AS provider_batch,
            a.ie_tipo_auditor_origem AS origin_auditor_type,
            a.cd_auditor_origem AS origin_auditor_code,
            SUBSTR(obter_nome_pf(a.cd_auditor_origem), 1, 255) AS origin_auditor,
            SUBSTR(obter_crm_medico(a.cd_auditor_origem), 1, 255) AS origin_council_number,
            a.uf_conselho_auditor_origem AS origin_council_uf,
            a.ie_tipo_auditor_destino AS destination_auditor_type,
            a.nm_auditor_destino AS destination_auditor,
            a.nr_seq_conselho_destino AS destination_council_number,
            a.uf_conselho_auditor_destino AS destination_council_uf,
            a.ds_mensagem_auditoria AS message,
            a.ds_anexo AS attachment,
            a.ie_status AS status
        FROM pls_auditoria_envio a
        WHERE (
            (:only_selected_account = 'S' AND a.nr_seq_conta = :account_number)
            OR (
                :only_selected_account = 'N'
                AND EXISTS (
                    SELECT 1
                    FROM pls_conta conta
                    WHERE conta.nr_sequencia = a.nr_seq_conta
                      AND conta.nr_seq_analise = :audit_number
                )
            )
        )
        ORDER BY a.nr_sequencia ASC
    """,
    "received": """
        SELECT
            a.nr_sequencia AS sequence,
            a.nr_seq_conta AS account_number,
            a.dt_geracao AS generated_at,
            a.dt_atualizacao AS updated_at,
            a.nr_guia_tiss_prestador AS provider_guide,
            a.nr_guia_tiss_operadora AS operator_guide,
            a.nr_doc_1 AS document_number_1,
            a.nr_doc_2 AS document_number_2,
            a.nr_lote_prestador AS provider_batch,
            a.ie_tipo_auditor_origem AS origin_auditor_type,
            a.nm_auditor_origem AS origin_auditor,
            a.nr_seq_conselho_origem AS origin_council_number,
            a.uf_conselho_auditor_origem AS origin_council_uf,
            a.ie_tipo_auditor_destino AS destination_auditor_type,
            a.nm_auditor_destino AS destination_auditor,
            a.nr_seq_conselho_destino AS destination_council_number,
            a.uf_conselho_auditor_destino AS destination_council_uf,
            a.ds_mensagem_auditoria AS message,
            a.ds_anexo AS attachment,
            a.ie_status AS status
        FROM pls_auditoria_recebimento a
        WHERE (
            (:only_selected_account = 'S' AND a.nr_seq_conta = :account_number)
            OR (
                :only_selected_account = 'N'
                AND EXISTS (
                    SELECT 1
                    FROM pls_conta conta
                    WHERE conta.nr_sequencia = a.nr_seq_conta
                      AND conta.nr_seq_analise = :audit_number
                )
            )
        )
        ORDER BY a.nr_sequencia ASC
    """,
}


MESSAGE_LOG_SQL = {
    "sent": """
        SELECT t.nr_sequencia AS transmission_sequence, t.ie_status AS status,
               t.dt_atualizacao AS sent_at, t.nm_usuario AS username,
               t.ds_mensagem AS message, l.nr_sequencia AS log_sequence,
               l.dt_atualizacao AS logged_at, l.ds_json AS content
          FROM pls_auditoria_envio_transm t
          LEFT JOIN pls_auditoria_envio_log l ON l.nr_seq_transm = t.nr_sequencia
         WHERE t.nr_seq_auditoria_envio = :sequence
         ORDER BY t.nr_sequencia DESC, l.nr_sequencia DESC
    """,
    "received": """
        SELECT t.nr_sequencia AS transmission_sequence, t.ie_status AS status,
               t.dt_atualizacao AS sent_at, t.nm_usuario AS username,
               t.ds_mensagem AS message, l.nr_sequencia AS log_sequence,
               l.dt_atualizacao AS logged_at, l.ds_json AS content
          FROM pls_auditoria_receb_transm t
          LEFT JOIN pls_auditoria_receb_log l ON l.nr_seq_transm = t.nr_sequencia
         WHERE t.nr_seq_auditoria_receb = :sequence
         ORDER BY t.nr_sequencia DESC, l.nr_sequencia DESC
    """,
}


def _serialize(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def get_audit_messages(
    connection: Any,
    audit_number: int,
    account_number: int,
    only_selected_account: bool,
    direction: str,
) -> list[dict[str, Any]]:
    """Retorna mensagens Tasy da conta selecionada ou de toda a análise."""
    if direction not in MESSAGE_SQL:
        raise ValueError("Direção de mensagem inválida")

    cursor = connection.cursor()
    try:
        cursor.execute(
            MESSAGE_SQL[direction],
            {
                "audit_number": audit_number,
                "account_number": account_number,
                "only_selected_account": "S" if only_selected_account else "N",
            },
        )
        columns = [column[0].lower() for column in cursor.description]
        return [
            {column: _serialize(value) for column, value in zip(columns, row)}
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def get_audit_message_logs(connection: Any, sequence: int, direction: str) -> list[dict[str, Any]]:
    """Retorna transmissões e logs de um envio ou recebimento."""
    if direction not in MESSAGE_LOG_SQL:
        raise ValueError("Direção de log inválida")

    cursor = connection.cursor()
    try:
        cursor.execute(MESSAGE_LOG_SQL[direction], {"sequence": sequence})
        transmissions: dict[int, dict[str, Any]] = {}
        for row in cursor.fetchall():
            (
                transmission_sequence,
                status,
                sent_at,
                username,
                message,
                log_sequence,
                logged_at,
                content,
            ) = row
            transmission = transmissions.setdefault(
                transmission_sequence,
                {
                    "sequence": transmission_sequence,
                    "status": status,
                    "sent_at": _serialize(sent_at),
                    "username": username,
                    "message": message,
                    "logs": [],
                },
            )
            if log_sequence is not None:
                transmission["logs"].append(
                    {
                        "sequence": log_sequence,
                        "logged_at": _serialize(logged_at),
                        "content": _as_text(content),
                    }
                )
        return list(transmissions.values())
    finally:
        cursor.close()


def get_sent_audit_message_logs(connection: Any, sequence: int) -> list[dict[str, Any]]:
    return get_audit_message_logs(connection, sequence, "sent")


def get_received_audit_message_logs(connection: Any, sequence: int) -> list[dict[str, Any]]:
    return get_audit_message_logs(connection, sequence, "received")


def update_sent_audit_message(connection: Any, sequence: int, data: dict[str, Any], username: str) -> None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            UPDATE pls_auditoria_envio
               SET nr_seq_conta = :account_number, nr_guia_tiss_prestador = :provider_guide,
                   nr_guia_tiss_operadora = :operator_guide, nr_doc_1 = :document_number_1,
                   nr_doc_2 = :document_number_2, nr_lote_prestador = :provider_batch,
                   ie_tipo_auditor_origem = :origin_auditor_type, cd_auditor_origem = :origin_auditor_code,
                   uf_conselho_auditor_origem = :origin_council_uf,
                   ie_tipo_auditor_destino = :destination_auditor_type, nm_auditor_destino = :destination_auditor,
                   nr_seq_conselho_destino = :destination_council_number,
                   uf_conselho_auditor_destino = :destination_council_uf,
                   ds_mensagem_auditoria = :message, nm_usuario = :username, dt_atualizacao = SYSDATE
             WHERE nr_sequencia = :sequence AND ie_status <> 'S'
            """,
            {**data, "sequence": sequence, "username": username},
        )
        if cursor.rowcount != 1:
            raise ValueError("Mensagem não encontrada ou já enviada com sucesso.")
        connection.commit()
    finally:
        cursor.close()


def delete_sent_audit_message(connection: Any, sequence: int) -> None:
    cursor = connection.cursor()
    try:
        cursor.execute("DELETE FROM pls_auditoria_envio WHERE nr_sequencia = :sequence", {"sequence": sequence})
        if cursor.rowcount != 1:
            raise ValueError("Mensagem de envio não encontrada.")
        connection.commit()
    finally:
        cursor.close()


def create_sent_response_for_received_message(
    connection: Any,
    received_sequence: int,
    username: str,
    establishment: int,
) -> None:
    """Cria, pelo fluxo padrão do Tasy, um envio de resposta ao recebimento."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "PTU_AUDITORIA_COBRANCA_PCK.CRIAR_ENVIO_RESPOSTA",
            [received_sequence, username, establishment],
        )
    finally:
        cursor.close()


def _as_text(value: Any) -> str:
    if hasattr(value, "read"):
        return value.read()
    return str(value or "")


def send_audit_message(
    connection: Any,
    sequence: int,
    username: str,
    establishment: int,
) -> dict[str, Any]:
    """Envia a mensagem pelo procedimento Oracle que encapsula o fluxo Tasy."""
    cursor = connection.cursor()
    try:
        transmission_output = cursor.var(oracledb.DB_TYPE_NUMBER)
        status_output = cursor.var(oracledb.DB_TYPE_VARCHAR, size=1)
        response_output = cursor.var(oracledb.DB_TYPE_CLOB)
        cursor.callproc(
            "INTERFACE_ENVIAR_MENSAGEM_AUDITORIA",
            [sequence, username, establishment, transmission_output, status_output, response_output],
        )
        return {
            "sequence": sequence,
            "transmission_sequence": int(transmission_output.getvalue()),
            "status": status_output.getvalue(),
            "response": _as_text(response_output.getvalue()),
        }
    except oracledb.DatabaseError as error:
        if "ORA-20001" in str(error):
            raise ValueError("Somente mensagens pendentes podem ser enviadas.") from error
        raise
    finally:
        cursor.close()


def create_sent_audit_message(connection: Any, data: dict[str, Any], username: str, establishment: int) -> int:
    cursor = connection.cursor()
    try:
        cursor.execute("SELECT pls_auditoria_envio_seq.NEXTVAL FROM dual")
        sequence = cursor.fetchone()[0]
        cursor.execute(
            """INSERT INTO pls_auditoria_envio (nr_sequencia, cd_estabelecimento, dt_atualizacao, nm_usuario,
                dt_atualizacao_nrec, nm_usuario_nrec, nr_seq_conta, nr_guia_tiss_prestador, nr_guia_tiss_operadora,
                nr_doc_1, nr_doc_2, nr_lote_prestador, ie_tipo_auditor_origem, cd_auditor_origem,
                uf_conselho_auditor_origem, ie_tipo_auditor_destino, nm_auditor_destino,
                nr_seq_conselho_destino, uf_conselho_auditor_destino, ds_mensagem_auditoria, ie_status, dt_geracao)
                VALUES (:sequence, :establishment, SYSDATE, :username, SYSDATE, :username, :account_number,
                :provider_guide, :operator_guide, :document_number_1, :document_number_2, :provider_batch,
                :origin_auditor_type, :origin_auditor_code, :origin_council_uf, :destination_auditor_type,
                :destination_auditor, :destination_council_number, :destination_council_uf, :message, 'P', SYSDATE)""",
            {**data, "sequence": sequence, "username": username, "establishment": establishment},
        )
        connection.commit()
        return sequence
    finally:
        cursor.close()
