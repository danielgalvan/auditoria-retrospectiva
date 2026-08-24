"""Consulta dos dados do beneficiário vinculados a uma análise."""

from typing import Any


BENEFICIARY_DATA_SQL = """
    SELECT
        a.nr_seq_analise,
        a.nr_seq_segurado,
        a.nm_beneficiario,
        a.ds_idade_benef,
        a.ds_tipo_acomodacao_benef,
        CASE pf.ie_sexo
            WHEN 'F' THEN 'Feminino'
            WHEN 'M' THEN 'Masculino'
            ELSE pf.ie_sexo
        END AS sexo
    FROM w_pls_analise_cabecalho a
    LEFT JOIN pls_segurado seg
        ON seg.nr_sequencia = a.nr_seq_segurado
    LEFT JOIN pessoa_fisica pf
        ON pf.cd_pessoa_fisica = seg.cd_pessoa_fisica
    WHERE a.nr_seq_analise = :nr_seq_analise
      AND a.nr_id_transacao = (
          SELECT MAX(atual.nr_id_transacao)
          FROM w_pls_analise_cabecalho atual
          WHERE atual.nr_seq_analise = :nr_seq_analise
      )
"""


def get_beneficiary_data(connection: Any, nr_seq_analise: int) -> dict[str, Any] | None:
    """Obtém os dados do beneficiário diretamente do Oracle, sem mock."""
    cursor = connection.cursor()

    try:
        cursor.execute(BENEFICIARY_DATA_SQL, {"nr_seq_analise": nr_seq_analise})
        row = cursor.fetchone()

        if row is None:
            return None

        columns = [column[0].lower() for column in cursor.description]
        result = dict(zip(columns, row))
        return {
            "beneficiary": result["nm_beneficiario"],
            "codBeneficiario": str(result["nr_seq_segurado"]),
            "age": result["ds_idade_benef"],
            "gender": result["sexo"],
            "accommodationType": result["ds_tipo_acomodacao_benef"],
        }
    finally:
        cursor.close()
