"""Consulta dos dados do beneficiário vinculados a uma análise."""

from typing import Any


BENEFICIARY_DATA_SQL = """
    SELECT
        temp.nr_sequencia AS nr_seq_analise,
        temp.nr_seq_segurado,
        SUBSTR(pls_obter_dados_segurado(temp.nr_seq_segurado, 'N'), 1, 255) AS nm_beneficiario,
        SUBSTR(pls_obter_idade_segurado(temp.nr_seq_segurado, SYSDATE, 'D'), 1, 30) AS ds_idade_benef,
        SUBSTR(pls_obter_acomodacoes_plano(seg.nr_seq_plano), 1, 255) AS ds_tipo_acomodacao_benef,
        CASE pf.ie_sexo
            WHEN 'F' THEN 'Feminino'
            WHEN 'M' THEN 'Masculino'
            ELSE pf.ie_sexo
        END AS sexo
    FROM pls_analise_conta_temp temp
    LEFT JOIN pls_segurado seg
        ON seg.nr_sequencia = temp.nr_seq_segurado
    LEFT JOIN pessoa_fisica pf
        ON pf.cd_pessoa_fisica = seg.cd_pessoa_fisica
    WHERE temp.nr_sequencia = :nr_seq_analise
      AND temp.nr_id_transacao = COALESCE(
          (
              SELECT MAX(transacao_solicitada.nr_id_transacao)
              FROM pls_analise_conta_temp transacao_solicitada
              WHERE transacao_solicitada.nr_sequencia = :nr_seq_analise
                AND transacao_solicitada.nr_id_transacao = :nr_id_transacao
          ),
          (
              SELECT MAX(ultima_transacao.nr_id_transacao)
              FROM pls_analise_conta_temp ultima_transacao
              WHERE ultima_transacao.nr_sequencia = :nr_seq_analise
          )
      )
"""


def get_beneficiary_data(connection: Any, nr_seq_analise: int, nr_id_transacao: int) -> dict[str, Any] | None:
    """Obtém os dados do beneficiário diretamente do Oracle, sem mock."""
    cursor = connection.cursor()

    try:
        cursor.execute(BENEFICIARY_DATA_SQL, {"nr_seq_analise": nr_seq_analise, "nr_id_transacao": nr_id_transacao})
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
