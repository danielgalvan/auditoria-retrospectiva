CREATE OR REPLACE VIEW interface_motivo_glosa_tiss_elegivel_v AS
SELECT motivo.nr_sequencia,
       motivo.cd_motivo_tiss,
       motivo.ds_motivo_tiss
  FROM tiss_motivo_glosa motivo
 WHERE EXISTS (
           SELECT 1
             FROM pls_versao_tiss_glosa versao
            WHERE versao.nr_seq_motivo_glosa = motivo.nr_sequencia
              AND versao.cd_versao_tiss = pls_obter_versao_tiss
       )
    OR NOT EXISTS (
           SELECT 1
             FROM pls_versao_tiss_glosa versao
            WHERE versao.nr_seq_motivo_glosa = motivo.nr_sequencia
       );
/
