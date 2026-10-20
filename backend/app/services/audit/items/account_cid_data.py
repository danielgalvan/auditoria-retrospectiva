"""Consulta e persistência dos CIDs delegadas ao Oracle."""

from typing import Any
import oracledb


def _cursor(connection: Any, procedure: str, params: list[Any]):
    cursor = connection.cursor()
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(f"INTERFACE_AUDITORIA_CID_PCK.{procedure}", [*params, output])
        return cursor, output.getvalue()
    except Exception:
        cursor.close()
        raise


def get_account_cid(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int, nr_seq_conta: int
) -> dict[str, Any] | None:
    cursor, result = _cursor(
        connection,
        "OBTER_CONTA",
        [nr_seq_analise, nr_id_transacao, nr_seq_conta],
    )
    try:
        row = result.fetchone()
    finally:
        result.close()
        cursor.close()

    if row is None:
        return None

    code, description, audited, audited_description = (
        str(value or "") for value in row
    )
    audited_cids = get_audited_cids(connection, nr_seq_analise)
    primary_cid = next(
        (item["display"] for item in audited_cids if item["position"] == 1),
        " – ".join(value for value in (audited, audited_description) if value),
    )
    return {
        "code": code,
        "description": description,
        "display": " – ".join(x for x in (code, description) if x),
        "auditedCid": primary_cid,
        "auditedCids": audited_cids,
    }


def get_audited_cids(connection: Any, nr_seq_analise: int) -> list[dict[str, Any]]:
    cursor, result = _cursor(connection, "OBTER_AUDITADOS", [nr_seq_analise])
    try:
        cids = []
        for position, code, description in result.fetchall():
            code = str(code or "").strip()
            description = str(description or "").strip()
            cids.append(
                {
                    "position": int(position),
                    "code": code,
                    "description": description,
                    "display": " – ".join(
                        value for value in (code, description) if value
                    ),
                }
            )
        return cids
    finally:
        result.close()
        cursor.close()


def update_account_audited_cid(
    connection: Any,
    nr_seq_analise: int,
    cid: str,
    nm_usuario: str,
    position: int = 1,
) -> dict[str, Any]:
    cursor = connection.cursor()
    output = cursor.var(str)
    try:
        procedure = "SALVAR_POSICAO" if cid else "EXCLUIR_POSICAO"
        params = (
            [nr_seq_analise, position, cid, nm_usuario, output]
            if cid
            else [nr_seq_analise, position, output]
        )
        cursor.callproc(f"INTERFACE_AUDITORIA_CID_PCK.{procedure}", params)
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        oracle_error = error.args[0] if error.args else None
        if getattr(oracle_error, "code", None) and abs(int(oracle_error.code)) == 20002:
            raise ValueError(
                "Remova os CIDs secundários antes do CID principal."
            ) from error
        raise
    finally:
        cursor.close()

    cids = get_audited_cids(connection, nr_seq_analise)
    primary_cid = next((item["display"] for item in cids if item["position"] == 1), "")
    return {"auditedCid": primary_cid, "auditedCids": cids}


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
