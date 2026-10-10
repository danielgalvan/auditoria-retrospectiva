import oracledb
from app.services.common.oracle_values import scalar_out


def _format_date(value):
    return value.isoformat() if value else None


def get_audit_observations(connection, audit_number, account_number=None):
    cursor = connection.cursor()
    audit_cursor = account_cursor = None
    try:
        audit_output = cursor.var(oracledb.CURSOR)
        account_output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.OBTER",
            [audit_number, account_number, audit_output, account_output],
        )
        audit_cursor, account_cursor = (
            audit_output.getvalue(),
            account_output.getvalue(),
        )
        audit_observations = [
            {
                "username": row[0] or "",
                "userDisplayName": (row[10] if len(row) > 10 else None) or row[0] or "",
                "registeredAt": _format_date(row[1]),
                "observation": row[2] or "",
                "observationGrid": row[3] or "",
                "sequence": int(row[4]),
            }
            for row in audit_cursor.fetchall()
        ]
        account_observations = [
            {
                "observation": row[0] or "",
                "observationGrid": row[1] or "",
                "materialAccountSequence": row[2],
                "sequence": int(row[3]),
                "updatedAt": _format_date(row[4]),
                "username": row[5] or row[7] or "",
                "userDisplayName": (row[11] if len(row) > 11 else None)
                or row[5]
                or row[7]
                or "",
            }
            for row in account_cursor.fetchall()
        ]
        return {"audit": audit_observations, "account": account_observations}
    finally:
        if audit_cursor is not None:
            audit_cursor.close()
        if account_cursor is not None:
            account_cursor.close()
        cursor.close()


def create_audit_observation(connection, audit_number, observation, username):
    return _create_observation(
        connection, "CRIAR_AUDITORIA", audit_number, observation, username
    )


def create_account_observation(connection, account_number, observation, username):
    return _create_observation(
        connection, "CRIAR_CONTA", account_number, observation, username
    )


def _create_observation(connection, action, scope_value, observation, username):
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.callproc(
            f"INTERFACE_AUDITORIA_OBSERVACOES_PCK.{action}",
            [scope_value, observation, username, sequence],
        )
        connection.commit()
        value = sequence.getvalue()
        return int(scalar_out(value))
    finally:
        cursor.close()


def update_audit_observation(connection, audit_number, sequence, observation, username):
    _update_observation(
        connection, "ALTERAR_AUDITORIA", audit_number, sequence, observation, username
    )


def update_account_observation(
    connection, account_number, sequence, observation, username
):
    _update_observation(
        connection, "ALTERAR_CONTA", account_number, sequence, observation, username
    )


def _update_observation(
    connection, action, scope_value, sequence, observation, username
):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"INTERFACE_AUDITORIA_OBSERVACOES_PCK.{action}",
            [scope_value, sequence, observation, username],
        )
        connection.commit()
    finally:
        cursor.close()


def delete_audit_observation(connection, audit_number, sequence):
    _delete_observation(connection, "EXCLUIR_AUDITORIA", audit_number, sequence)


def delete_account_observation(connection, account_number, sequence):
    _delete_observation(connection, "EXCLUIR_CONTA", account_number, sequence)


def _delete_observation(connection, action, scope_value, sequence):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"INTERFACE_AUDITORIA_OBSERVACOES_PCK.{action}", [scope_value, sequence]
        )
        connection.commit()
    finally:
        cursor.close()
