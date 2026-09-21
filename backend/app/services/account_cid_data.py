"""Consulta e persistência dos CIDs delegadas ao Oracle."""

from typing import Any
import oracledb


def _cursor(connection: Any, procedure: str, params: list[Any]):
    cursor = connection.cursor()
    output = cursor.var(oracledb.CURSOR)
    cursor.callproc(f"INTERFACE_AUDITORIA_CID_PCK.{procedure}", [*params, output])
    return cursor, output.getvalue()


def get_account_cid(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int, nr_seq_conta: int
) -> dict[str, str] | None:
    cursor, result = _cursor(
        connection,
        "OBTER_CONTA",
        [nr_seq_analise, nr_id_transacao, nr_seq_conta],
    )
    try:
        row = result.fetchone()
        if row is None:
            return None
        code, description, audited, audited_description = row
        code, description, audited, audited_description = (
            str(v or "") for v in (code, description, audited, audited_description)
        )
        return {
            "code": code,
            "description": description,
            "display": " – ".join(x for x in (code, description) if x),
            "auditedCid": " – ".join(x for x in (audited, audited_description) if x),
        }
    finally:
        result.close()
        cursor.close()


def update_account_audited_cid(
    connection: Any, nr_seq_analise: int, cid: str, nm_usuario: str
) -> str | None:
    cursor = connection.cursor()
    output = cursor.var(str)
    try:
        procedure = "SALVAR" if cid else "EXCLUIR"
        params = (
            [nr_seq_analise, cid, nm_usuario, output]
            if cid
            else [nr_seq_analise, output]
        )
        cursor.callproc(f"INTERFACE_AUDITORIA_CID_PCK.{procedure}", params)
        connection.commit()
        return cid or None
    finally:
        cursor.close()


def search_cids(connection: Any, term: str) -> list[dict[str, str]]:
    cursor, result = _cursor(connection, "PESQUISAR", [term.strip()])
    try:
        return [
            {"code": str(code).strip(), "description": str(description).strip()}
            for code, description in result.fetchall()
        ]
    finally:
        result.close()
        cursor.close()
