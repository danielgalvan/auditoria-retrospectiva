/* Fonte comum dos membros elegíveis da equipe de intercâmbio.
   O papel individual é a configuração atual. A classificação e a habilitação
   do grupo são opcionais e servem apenas como compatibilidade com cadastros antigos. */
CREATE OR REPLACE VIEW interface_medico_intercambio_equipe_v AS
SELECT membro.nr_sequencia,
       SUBSTR(obter_nome_usuario(membro.nm_usuario_exec), 1, 80) ds,
       membro.nm_usuario_exec,
       NVL(membro.ie_situacao, 'A') ie_situacao,
       NVL(usuario_config.ie_papel,
           NVL(configuracao.ie_papel, grupo_config.ie_papel)) ie_papel,
       CASE NVL(usuario_config.ie_papel,
                NVL(configuracao.ie_papel, grupo_config.ie_papel))
           WHEN 'G' THEN 'Gestão'
           WHEN 'E' THEN 'Enfermagem'
           WHEN 'M' THEN 'Médica'
           WHEN 'V' THEN 'Visualização'
       END ds_papel,
       NVL(configuracao.ie_ativo, 'N') ie_ativo,
       CASE
           WHEN usuario_config.nm_usuario_atualizacao IS NOT NULL
            AND usuario_config.dt_atualizacao >= NVL(
                configuracao.dt_atualizacao,
                usuario_config.dt_atualizacao
            )
            AND usuario_config.dt_atualizacao >= NVL(
                grupo_config.dt_atualizacao,
                usuario_config.dt_atualizacao
            )
               THEN usuario_config.nm_usuario_atualizacao
           WHEN configuracao.nm_usuario IS NOT NULL
            AND configuracao.dt_atualizacao >= NVL(
                grupo_config.dt_atualizacao,
                configuracao.dt_atualizacao
            )
               THEN configuracao.nm_usuario
           ELSE grupo_config.nm_usuario
       END nm_usuario,
       CASE
           WHEN usuario_config.nm_usuario_atualizacao IS NOT NULL
            AND usuario_config.dt_atualizacao >= NVL(
                configuracao.dt_atualizacao,
                usuario_config.dt_atualizacao
            )
            AND usuario_config.dt_atualizacao >= NVL(
                grupo_config.dt_atualizacao,
                usuario_config.dt_atualizacao
            )
               THEN usuario_config.dt_atualizacao
           WHEN configuracao.nm_usuario IS NOT NULL
            AND configuracao.dt_atualizacao >= NVL(
                grupo_config.dt_atualizacao,
                configuracao.dt_atualizacao
            )
               THEN configuracao.dt_atualizacao
           ELSE grupo_config.dt_atualizacao
       END dt_atualizacao,
       ROW_NUMBER() OVER (
           PARTITION BY membro.nm_usuario_exec
           ORDER BY CASE WHEN NVL(membro.ie_situacao, 'A') = 'A' THEN 0 ELSE 1 END,
                    membro.nr_sequencia
       ) rn
  FROM pls_membro_grupo_aud membro
  JOIN pls_grupo_auditor grupo
    ON grupo.nr_sequencia = membro.nr_seq_grupo
   AND grupo.ie_situacao = 'A'
  LEFT JOIN pls_classif_grupo_auditor classificacao_core
    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
   AND classificacao_core.ie_situacao = 'A'
  LEFT JOIN interface_classificacao_grupo_auditor classificacao
    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
   AND classificacao.ie_situacao = 'A'
  LEFT JOIN interface_grupo_auditor_config grupo_config
    ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
   AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
   AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
   AND grupo_config.ie_situacao = 'A'
  LEFT JOIN interface_medico_intercambio_config configuracao
    ON configuracao.nr_seq_membro_grupo = membro.nr_sequencia
  LEFT JOIN interface_usuario_auditoria_config usuario_config
    ON usuario_config.nm_usuario = UPPER(TRIM(membro.nm_usuario_exec));
/
