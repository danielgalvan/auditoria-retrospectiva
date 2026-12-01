"""Persistência das decisões da ficha de Segunda Consulta."""

from typing import Any


_DECISION_TO_CODE = {"sem_acao": "N", "liberar": "L", "glosar": "G"}
_CODE_TO_DECISION = {value: key for key, value in _DECISION_TO_CODE.items()}


def get_second_consultation_decision(
    connection: Any, nr_seq_analise: int, nr_seq_guia: int
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT ie_decisao, ds_complemento, nm_usuario, dt_atualizacao
              FROM interface_aud_seg_cons_decisao
             WHERE nr_seq_analise = :nr_seq_analise
               AND nr_seq_guia = :nr_seq_guia
            """,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_guia": nr_seq_guia},
        )
        row = cursor.fetchone()
    finally:
        cursor.close()

    if row is None:
        return None

    decision_code, complement, username, updated_at = row
    return {
        "decision": _CODE_TO_DECISION.get(str(decision_code or "").strip().upper()),
        "complement": str(complement or ""),
        "username": str(username or "").strip(),
        "updatedAt": updated_at.isoformat() if updated_at else None,
    }


def save_second_consultation_decision(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_guia: int,
    decision: str,
    complement: str,
    username: str,
) -> dict[str, Any]:
    decision_code = _DECISION_TO_CODE.get(decision)
    if decision_code is None:
        raise ValueError("Decisão de Segunda Consulta inválida.")

    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT 1
              FROM pls_conta
             WHERE nr_seq_analise = :nr_seq_analise
               AND nr_seq_guia = :nr_seq_guia
               AND ROWNUM = 1
            """,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_guia": nr_seq_guia},
        )
        if cursor.fetchone() is None:
            raise ValueError("A guia informada não pertence à análise.")

        parameters = {
            "nr_seq_analise": nr_seq_analise,
            "nr_seq_guia": nr_seq_guia,
            "ie_decisao": decision_code,
            "ds_complemento": complement.strip() or None,
            "nm_usuario": username.strip().upper(),
        }
        cursor.execute(
            """
            MERGE INTO interface_aud_seg_cons_decisao destino
            USING (
                SELECT :nr_seq_analise nr_seq_analise,
                       :nr_seq_guia nr_seq_guia
                  FROM dual
            ) origem
               ON (destino.nr_seq_analise = origem.nr_seq_analise
               AND destino.nr_seq_guia = origem.nr_seq_guia)
            WHEN MATCHED THEN UPDATE SET
                 destino.ie_decisao = :ie_decisao,
                 destino.ds_complemento = :ds_complemento,
                 destino.nm_usuario = :nm_usuario,
                 destino.dt_atualizacao = SYSDATE
            WHEN NOT MATCHED THEN INSERT (
                 nr_seq_analise,
                 nr_seq_guia,
                 ie_decisao,
                 ds_complemento,
                 nm_usuario
            ) VALUES (
                 :nr_seq_analise,
                 :nr_seq_guia,
                 :ie_decisao,
                 :ds_complemento,
                 :nm_usuario
            )
            """,
            parameters,
        )
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()

    return get_second_consultation_decision(connection, nr_seq_analise, nr_seq_guia) or {}
