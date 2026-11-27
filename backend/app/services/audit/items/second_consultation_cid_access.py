"""Permissões para edição de CID na ficha de Segunda Consulta."""

from typing import Any


def is_second_consultation_group_auditor(
    connection: Any,
    audit_number: int,
    group_sequence: int | None,
    username: str | None,
) -> bool:
    """Confirma o vínculo ativo do login executor ao grupo S atribuído à análise."""
    if not group_sequence or not str(username or "").strip():
        return False

    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT 1
              FROM pls_analise_conta analise
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_sequencia = :group_sequence
               AND grupo.cd_estabelecimento = analise.cd_estabelecimento
               AND grupo.ie_situacao = 'A'
               AND (
                    analise.nr_seq_grupo_auditor = grupo.nr_sequencia
                    OR EXISTS (
                        SELECT 1
                          FROM pls_auditoria_conta_grupo vinculo
                         WHERE vinculo.nr_seq_analise = analise.nr_sequencia
                           AND vinculo.nr_seq_grupo = grupo.nr_sequencia
                           AND vinculo.dt_liberacao IS NULL
                    )
               )
              JOIN pls_classif_grupo_auditor classificacao_core
                ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
               AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao_core.ie_situacao = 'A'
              JOIN interface_classificacao_grupo_auditor classificacao
                ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao.ie_situacao = 'A'
              JOIN interface_grupo_auditor_config configuracao
                ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
               AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
               AND configuracao.ie_situacao = 'A'
               AND configuracao.ie_papel = 'S'
              JOIN pls_membro_grupo_aud membro
                ON membro.nr_seq_grupo = grupo.nr_sequencia
               AND membro.ie_situacao = 'A'
             WHERE analise.nr_sequencia = :audit_number
               AND UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(TRIM(:username))
             FETCH FIRST 1 ROWS ONLY
            """,
            {
                "audit_number": audit_number,
                "group_sequence": group_sequence,
                "username": username,
            },
        )
        return cursor.fetchone() is not None
    finally:
        cursor.close()
