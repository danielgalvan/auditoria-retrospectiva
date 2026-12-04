/* Grupos ativos vinculados a classificações de auditoria técnica habilitadas na interface. */
CREATE OR REPLACE VIEW interface_grupos_auditoria_tecnica_v AS
SELECT grupo.nr_sequencia,
       grupo.cd_estabelecimento,
       grupo.nr_seq_classificacao
  FROM pls_grupo_auditor grupo
  JOIN pls_classif_grupo_auditor classificacao_core
    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
   AND classificacao_core.ie_situacao = 'A'
  JOIN interface_classificacao_grupo_auditor classificacao
    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
   AND classificacao.ie_situacao = 'A'
 WHERE grupo.ie_situacao = 'A';
/
