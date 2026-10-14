from typing import Any
import oracledb


def search_audit_message_auditors(connection: Any, term: str) -> list[dict[str, str]]:
    c = connection.cursor()
    o = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_CATALOGOS_PCK.PESQUISAR_AUDITORES_MENSAGEM",
            [term.strip(), o],
        )
        r = o.getvalue()
        return [
            {
                "value": str(a).strip(),
                "label": str(b).strip(),
                "councilNumber": str(d).strip() if d is not None else "",
                "councilUf": str(e).strip() if e is not None else "",
            }
            for a, b, d, e in r.fetchall()
        ]
    finally:
        try:
            if r is not None:
                r.close()
        finally:
            c.close()
