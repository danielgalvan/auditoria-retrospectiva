from datetime import datetime

LIST_INTERNAL_MESSAGES_SQL = """
    SELECT nr_sequencia,
           nr_seq_conta,
           ds_mensagem,
           ie_liberada,
           SUBSTR(obter_nome_usuario(nm_usuario_nrec), 1, 80) AS nm_autor,
           nm_usuario_nrec,
           dt_atualizacao_nrec,
           dt_atualizacao
      FROM interface_mensagem_interna_aud
     WHERE nr_seq_analise = :audit_number
       AND nr_seq_conta = :account_number
       AND (ie_liberada = 'S' OR nm_usuario_nrec = :username)
     ORDER BY dt_atualizacao_nrec DESC, nr_sequencia DESC
"""


def _row_to_message(row, username):
    created_at = row[6]
    updated_at = row[7]
    is_author = (row[5] or "") == username
    return {
        "sequence": int(row[0]),
        "accountNumber": int(row[1]),
        "message": row[2] or "",
        "released": row[3] == "S",
        "author": row[4] or row[5] or "",
        "createdAt": (
            created_at.isoformat() if isinstance(created_at, datetime) else created_at
        ),
        "updatedAt": (
            updated_at.isoformat() if isinstance(updated_at, datetime) else updated_at
        ),
        "canEdit": is_author and row[3] == "N",
        "canRelease": is_author and row[3] == "N",
        "canDelete": is_author,
    }


def get_internal_audit_messages(connection, audit_number, account_number, username):
    cursor = connection.cursor()
    try:
        cursor.execute(
            LIST_INTERNAL_MESSAGES_SQL,
            audit_number=audit_number,
            account_number=account_number,
            username=username,
        )
        return [_row_to_message(row, username) for row in cursor.fetchall()]
    finally:
        cursor.close()


def create_internal_audit_message(
    connection, audit_number, account_number, message, username
):
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.execute(
            """
            INSERT INTO interface_mensagem_interna_aud (
                nr_sequencia, nr_seq_analise, nr_seq_conta, ds_mensagem,
                ie_liberada, nm_usuario, dt_atualizacao,
                nm_usuario_nrec, dt_atualizacao_nrec, ds_timezone
            ) VALUES (
                interface_mensagem_interna_aud_seq.NEXTVAL, :audit_number,
                :account_number, :message, 'N', :username, SYSDATE,
                :username, SYSDATE, 'America/Sao_Paulo'
            ) RETURNING nr_sequencia INTO :sequence
            """,
            audit_number=audit_number,
            account_number=account_number,
            message=message.strip(),
            username=username,
            sequence=sequence,
        )
        connection.commit()
        return int(sequence.getvalue()[0])
    finally:
        cursor.close()


def update_internal_audit_message(
    connection, audit_number, sequence, message, username
):
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            UPDATE interface_mensagem_interna_aud
               SET ds_mensagem = :message,
                   nm_usuario = :username,
                   dt_atualizacao = SYSDATE
             WHERE nr_sequencia = :sequence
               AND nr_seq_analise = :audit_number
               AND nm_usuario_nrec = :username
               AND ie_liberada = 'N'
            """,
            sequence=sequence,
            audit_number=audit_number,
            message=message.strip(),
            username=username,
        )
        if cursor.rowcount != 1:
            raise ValueError("Somente o autor pode editar mensagens em rascunho.")
        connection.commit()
    finally:
        cursor.close()


def release_internal_audit_message(connection, audit_number, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            UPDATE interface_mensagem_interna_aud
               SET ie_liberada = 'S',
                   nm_usuario = :username,
                   dt_atualizacao = SYSDATE
             WHERE nr_sequencia = :sequence
               AND nr_seq_analise = :audit_number
               AND nm_usuario_nrec = :username
               AND ie_liberada = 'N'
            """,
            sequence=sequence,
            audit_number=audit_number,
            username=username,
        )
        if cursor.rowcount != 1:
            raise ValueError("Somente o autor pode liberar mensagens em rascunho.")
        connection.commit()
    finally:
        cursor.close()


def delete_internal_audit_message(connection, audit_number, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            DELETE FROM interface_mensagem_interna_aud
             WHERE nr_sequencia = :sequence
               AND nr_seq_analise = :audit_number
               AND nm_usuario_nrec = :username
            """,
            sequence=sequence,
            audit_number=audit_number,
            username=username,
        )
        if cursor.rowcount != 1:
            raise ValueError("Somente o autor pode excluir a mensagem.")
        connection.commit()
    finally:
        cursor.close()
