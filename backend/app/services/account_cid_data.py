"""Consulta e persistência dos CIDs da conta selecionada."""

from typing import Any


ACCOUNT_CID_SQL = """
    SELECT
        pls_obter_cid_conta(:nr_seq_conta) AS cd_cid,
        obter_desc_cid(pls_obter_cid_conta(:nr_seq_conta)) AS ds_cid,
        (
            SELECT LISTAGG(
                cid_audit.cd_cid || ' – ' || obter_desc_cid(cid_audit.cd_cid),
                '; '
            ) WITHIN GROUP (ORDER BY cid_audit.cd_cid)
            FROM interface_cid_auditor_conta_analise cid_audit
            WHERE cid_audit.nr_seq_conta = conta.nr_sequencia
              AND cid_audit.nr_seq_analise = :nr_seq_analise
        ) AS cd_cid_audit,
        NULL AS ds_cid_audit
    FROM pls_conta conta
    WHERE conta.nr_sequencia = :nr_seq_conta
"""


INSERT_AUDITED_CID_SQL = """
    INSERT INTO interface_cid_auditor_conta_analise (
        nr_sequencia,
        nr_seq_conta,
        nr_seq_analise,
        cd_cid,
        nm_usuario
    ) VALUES (
        interface_cid_auditor_conta_analise_seq.NEXTVAL,
        :nr_seq_conta,
        :nr_seq_analise,
        :cd_cid,
        :nm_usuario
    )
"""


DELETE_AUDITED_CID_SQL = """
    DELETE FROM interface_cid_auditor_conta_analise
     WHERE nr_seq_conta = :nr_seq_conta
       AND nr_seq_analise = :nr_seq_analise
"""


CID_SEARCH_SQL = """
    SELECT
        a.cd_doenca_cid,
        a.ds_doenca_cid
    FROM cid_doenca a
    WHERE NVL(a.ie_situacao, 'A') = 'A'
      AND (
          UPPER(elimina_acentuacao(a.cd_doenca_cid)) LIKE '%' || UPPER(elimina_acentuacao(:term)) || '%'
          OR UPPER(elimina_acentuacao(a.ds_doenca_cid)) LIKE '%' || UPPER(elimina_acentuacao(:term)) || '%'
      )
    ORDER BY a.ds_doenca_cid
    FETCH FIRST 20 ROWS ONLY
"""


def get_account_cid(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> dict[str, str] | None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            ACCOUNT_CID_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_seq_conta": nr_seq_conta},
        )
        row = cursor.fetchone()
        if row is None:
            return None

        code, description, audited_code, audited_description = row
        code_text = str(code or "")
        description_text = str(description or "")
        audited_code_text = str(audited_code or "")
        audited_description_text = str(audited_description or "")
        return {
            "code": code_text,
            "description": description_text,
            "display": " – ".join(part for part in (code_text, description_text) if part),
            "auditedCid": " – ".join(
                part for part in (audited_code_text, audited_description_text) if part
            ),
        }
    finally:
        cursor.close()


def update_account_audited_cid(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    cid: str,
    nm_usuario: str,
) -> str | None:
    """Inclui ou exclui CIDs informados pelo auditor na análise selecionada."""
    cursor = connection.cursor()
    try:
        parameters = {
            "nr_seq_conta": nr_seq_conta,
            "nr_seq_analise": nr_seq_analise,
        }
        if cid:
            cursor.execute(
                INSERT_AUDITED_CID_SQL,
                {**parameters, "cd_cid": cid, "nm_usuario": nm_usuario},
            )
        else:
            cursor.execute(DELETE_AUDITED_CID_SQL, parameters)

        if cid and cursor.rowcount != 1:
            return None

        connection.commit()
        return cid
    finally:
        cursor.close()


def search_cids(connection: Any, term: str) -> list[dict[str, str]]:
    """Localiza CIDs ativos por código ou descrição para o autocomplete."""
    cursor = connection.cursor()
    try:
        cursor.execute(CID_SEARCH_SQL, {"term": term.strip()})
        return [
            {"code": str(code).strip(), "description": str(description).strip()}
            for code, description in cursor.fetchall()
        ]
    finally:
        cursor.close()
