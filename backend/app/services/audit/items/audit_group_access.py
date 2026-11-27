"""Acesso de leitura à área principal de auditorias."""

from typing import Any


def has_active_regular_audit_group_access(
    connection: Any, establishment: int, username: str | None
) -> bool:
    """Verifica se o usuário está ativo em um grupo de auditoria comum configurado."""
    if establishment <= 0 or not str(username or "").strip():
        return False

    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT 1
              FROM pls_grupo_auditor grupo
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
               AND configuracao.ie_papel IN ('G', 'E', 'M', 'V')
              JOIN pls_membro_grupo_aud membro
                ON membro.nr_seq_grupo = grupo.nr_sequencia
               AND membro.ie_situacao = 'A'
             WHERE grupo.cd_estabelecimento = :establishment
               AND grupo.ie_situacao = 'A'
               AND UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(TRIM(:username))
             FETCH FIRST 1 ROWS ONLY
            """,
            {"establishment": establishment, "username": username},
        )
        return cursor.fetchone() is not None
    finally:
        cursor.close()
