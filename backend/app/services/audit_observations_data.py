AUDIT_OBSERVATIONS_SQL = """
    SELECT nm_usuario,
           dt_registro,
           ds_observacao,
           SUBSTR(ds_observacao, 1, 255) AS ds_observacao_grid,
           nr_sequencia,
           dt_atualizacao,
           dt_atualizacao_nrec,
           nm_usuario_nrec,
           nr_seq_analise,
           ds_timezone
      FROM pls_analise_observacao
     WHERE nr_seq_analise = :audit_number
     ORDER BY dt_registro DESC, nr_sequencia DESC
"""

ACCOUNT_OBSERVATIONS_SQL = """
    SELECT ds_observacao,
           SUBSTR(ds_observacao, 1, 255) AS ds_observacao_grid,
           nr_seq_conta_mat,
           nr_sequencia,
           dt_atualizacao,
           nm_usuario,
           dt_atualizacao_nrec,
           nm_usuario_nrec,
           nr_seq_conta,
           nr_seq_conta_proc,
           ds_timezone
      FROM pls_conta_observacao_a500
     WHERE nr_seq_conta = :account_number
     ORDER BY dt_atualizacao DESC, nr_sequencia DESC
"""


def _format_date(value):
    return value.isoformat() if value else None


def get_audit_observations(connection, audit_number, account_number):
    cursor = connection.cursor()
    try:
        cursor.execute(AUDIT_OBSERVATIONS_SQL, audit_number=audit_number)
        audit_observations = [
            {
                "username": row[0] or "",
                "registeredAt": _format_date(row[1]),
                "observation": row[2] or "",
                "observationGrid": row[3] or "",
                "sequence": int(row[4]),
            }
            for row in cursor.fetchall()
        ]
        cursor.execute(ACCOUNT_OBSERVATIONS_SQL, account_number=account_number)
        account_observations = [
            {
                "observation": row[0] or "",
                "observationGrid": row[1] or "",
                "materialAccountSequence": row[2],
                "sequence": int(row[3]),
                "updatedAt": _format_date(row[4]),
                "username": row[5] or row[7] or "",
            }
            for row in cursor.fetchall()
        ]
        return {"audit": audit_observations, "account": account_observations}
    finally:
        cursor.close()


def create_audit_observation(connection, audit_number, observation, username):
    return _create_observation(
        connection,
        """
        INSERT INTO pls_analise_observacao (
            nr_sequencia, nr_seq_analise, ds_observacao, dt_registro,
            dt_atualizacao, nm_usuario, dt_atualizacao_nrec,
            nm_usuario_nrec, ds_timezone
        ) VALUES (
            pls_analise_observacao_seq.NEXTVAL, :scope_value, :observation,
            SYSDATE, SYSDATE, :username, SYSDATE, :username, 'America/Sao_Paulo'
        ) RETURNING nr_sequencia INTO :sequence
        """,
        audit_number,
        observation,
        username,
    )


def create_account_observation(connection, account_number, observation, username):
    return _create_observation(
        connection,
        """
        INSERT INTO pls_conta_observacao_a500 (
            nr_sequencia, ds_observacao, dt_atualizacao, nm_usuario,
            dt_atualizacao_nrec, nm_usuario_nrec, nr_seq_conta, ds_timezone
        ) VALUES (
            pls_conta_observacao_a500_seq.NEXTVAL, :observation, SYSDATE,
            :username, SYSDATE, :username, :scope_value, 'America/Sao_Paulo'
        ) RETURNING nr_sequencia INTO :sequence
        """,
        account_number,
        observation,
        username,
    )


def _create_observation(connection, sql, scope_value, observation, username):
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.execute(
            sql,
            scope_value=scope_value,
            observation=observation.strip(),
            username=username,
            sequence=sequence,
        )
        connection.commit()
        return int(sequence.getvalue()[0])
    finally:
        cursor.close()


def update_audit_observation(connection, audit_number, sequence, observation, username):
    _update_observation(
        connection,
        "pls_analise_observacao",
        "nr_seq_analise",
        audit_number,
        sequence,
        observation,
        username,
    )


def update_account_observation(
    connection, account_number, sequence, observation, username
):
    _update_observation(
        connection,
        "pls_conta_observacao_a500",
        "nr_seq_conta",
        account_number,
        sequence,
        observation,
        username,
    )


def _update_observation(
    connection, table_name, scope_column, scope_value, sequence, observation, username
):
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""UPDATE {table_name}
                   SET ds_observacao = :observation, nm_usuario = :username,
                       dt_atualizacao = SYSDATE
                 WHERE nr_sequencia = :sequence AND {scope_column} = :scope_value""",
            observation=observation.strip(),
            username=username,
            sequence=sequence,
            scope_value=scope_value,
        )
        if cursor.rowcount != 1:
            raise ValueError("Observação não encontrada no contexto informado.")
        connection.commit()
    finally:
        cursor.close()


def delete_audit_observation(connection, audit_number, sequence):
    _delete_observation(
        connection, "pls_analise_observacao", "nr_seq_analise", audit_number, sequence
    )


def delete_account_observation(connection, account_number, sequence):
    _delete_observation(
        connection,
        "pls_conta_observacao_a500",
        "nr_seq_conta",
        account_number,
        sequence,
    )


def _delete_observation(connection, table_name, scope_column, scope_value, sequence):
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"DELETE FROM {table_name} WHERE nr_sequencia = :sequence AND {scope_column} = :scope_value",
            sequence=sequence,
            scope_value=scope_value,
        )
        if cursor.rowcount != 1:
            raise ValueError("Observação não encontrada no contexto informado.")
        connection.commit()
    finally:
        cursor.close()
