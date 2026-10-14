import oracledb


def get_audit_message_auditor_types(connection):
    c = connection.cursor()
    o = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_CATALOGOS_PCK.OBTER_TIPOS_AUDITOR_MENSAGEM",
            [o],
        )
        r = o.getvalue()
        return [
            {"value": str(a).strip(), "label": str(b).strip()} for a, b in r.fetchall()
        ]
    finally:
        try:
            if r is not None:
                r.close()
        finally:
            c.close()
