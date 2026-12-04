/* Consultas de ocorrências vinculadas à análise. */
CREATE OR REPLACE PACKAGE interface_auditoria_ocorrencias_pck AS
    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_pareceres_item (
        analise_p IN NUMBER,
        conta_proc_p IN NUMBER,
        conta_mat_p IN NUMBER,
        proc_partic_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE obter_pareceres_conta (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE obter_historico_item (
        analise_p IN NUMBER,
        conta_proc_p IN NUMBER,
        conta_mat_p IN NUMBER,
        proc_partic_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE obter_historico_conta (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );

    PROCEDURE obter_observacao_glosa_ocorrencia (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        ocorrencia_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
END interface_auditoria_ocorrencias_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_ocorrencias_pck AS

    PROCEDURE obter_pareceres_item (
        analise_p IN NUMBER,
        conta_proc_p IN NUMBER,
        conta_mat_p IN NUMBER,
        proc_partic_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
      IF (CASE WHEN conta_proc_p IS NULL THEN 0 ELSE 1 END
          + CASE WHEN conta_mat_p IS NULL THEN 0 ELSE 1 END
          + CASE WHEN proc_partic_p IS NULL THEN 0 ELSE 1 END) <> 1 THEN
        RAISE_APPLICATION_ERROR(-20001, 'Informe exatamente um identificador do item.');
      END IF;

      OPEN c1 FOR
        SELECT SUBSTR(a.ds_parecer, 1, 4000) ds_parecer,
               SUBSTR(b.nm_grupo_auditor, 1, 255) ds_grupo,
               SUBSTR(obter_nome_usuario(a.nm_usuario), 1, 255) nm_auditor,
               a.dt_atualizacao dt_parecer
          FROM pls_analise_fluxo_item a
          LEFT JOIN pls_grupo_auditor b
            ON b.nr_sequencia = a.nr_seq_grupo
         WHERE a.nr_seq_analise = analise_p
           AND (
               (conta_proc_p IS NOT NULL AND a.nr_seq_conta_proc = conta_proc_p)
               OR (conta_mat_p IS NOT NULL AND a.nr_seq_conta_mat = conta_mat_p)
               OR (proc_partic_p IS NOT NULL AND a.nr_seq_proc_partic = proc_partic_p)
           )
         ORDER BY a.dt_atualizacao DESC;
    END obter_pareceres_item;

    PROCEDURE obter_pareceres_conta (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
      OPEN c1 FOR
        SELECT SUBSTR(a.ds_parecer, 1, 4000) ds_parecer,
               SUBSTR(b.nm_grupo_auditor, 1, 255) ds_grupo,
               SUBSTR(obter_nome_usuario(a.nm_usuario), 1, 255) nm_auditor,
               a.dt_atualizacao dt_parecer
          FROM pls_analise_fluxo_item a
          LEFT JOIN pls_grupo_auditor b
            ON b.nr_sequencia = a.nr_seq_grupo
         WHERE a.nr_seq_analise = analise_p
           AND a.nr_seq_conta = conta_p
         ORDER BY a.dt_atualizacao DESC;
    END obter_pareceres_conta;

    PROCEDURE obter_historico_item (
        analise_p IN NUMBER,
        conta_proc_p IN NUMBER,
        conta_mat_p IN NUMBER,
        proc_partic_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
      IF (CASE WHEN conta_proc_p IS NULL THEN 0 ELSE 1 END
          + CASE WHEN conta_mat_p IS NULL THEN 0 ELSE 1 END
          + CASE WHEN proc_partic_p IS NULL THEN 0 ELSE 1 END) <> 1 THEN
        RAISE_APPLICATION_ERROR(-20950, 'Informe exatamente um identificador de procedimento, material ou participante.');
      END IF;

      OPEN c1 FOR
        SELECT SUBSTR(obter_valor_dominio(3870, a.ie_tipo_historico), 1, 255) ds_tipo_historico,
               a.dt_atualizacao,
               a.nm_usuario,
               SUBSTR(pls_obter_nome_grupo_auditor(a.nr_seq_grupo), 1, 255) ds_grupo,
               SUBSTR(a.ds_observacao, 1, 255) ds_obs,
               a.nr_sequencia,
               a.ds_observacao,
               SUBSTR(DECODE(a.ie_tipo_item,
                             'P', 'Procedimento',
                             'M', 'Material',
                             '', DECODE(a.nr_seq_ocorrencia, '', 'Glosa', 'Ocorrência')),
                      1, 255) ds_tipo_item
          FROM pls_hist_analise_conta a
         WHERE a.nr_seq_analise = analise_p
           AND ((conta_proc_p IS NOT NULL AND a.nr_seq_conta_proc = conta_proc_p)
             OR (conta_mat_p IS NOT NULL AND a.nr_seq_conta_mat = conta_mat_p)
             OR (proc_partic_p IS NOT NULL AND a.nr_seq_proc_partic = proc_partic_p))
         ORDER BY a.dt_atualizacao DESC,
                  a.nr_sequencia ASC;
    END obter_historico_item;

    PROCEDURE obter_historico_conta (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
      IF analise_p IS NULL OR conta_p IS NULL THEN
        RAISE_APPLICATION_ERROR(-20951, 'Informe a análise e a conta para consultar o histórico.');
      END IF;

      OPEN c1 FOR
        SELECT SUBSTR(obter_valor_dominio(3870, historico.ie_tipo_historico), 1, 255) ds_tipo_historico,
               historico.dt_atualizacao,
               historico.nm_usuario,
               SUBSTR(pls_obter_nome_grupo_auditor(historico.nr_seq_grupo), 1, 255) ds_grupo,
               historico.nr_sequencia,
               historico.ds_observacao,
               SUBSTR(DECODE(historico.ie_tipo_item,
                             'P', 'Procedimento',
                             'M', 'Material',
                             '', DECODE(historico.nr_seq_ocorrencia, '', 'Glosa', 'Ocorrência')),
                      1, 255) ds_tipo_item,
               historico.nr_seq_ocorrencia
          FROM pls_hist_analise_conta historico
         WHERE historico.nr_seq_analise = analise_p
           AND historico.nr_seq_conta = conta_p
         ORDER BY historico.dt_atualizacao DESC,
                  historico.nr_sequencia ASC;
    END obter_historico_conta;

    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT item.nr_sequencia,
               item.ie_situacao,
               item.ds_status,
               item.ds_glosa_ocorrencia,
               item.ds_tipo,
               item.cd_ocorrencia,
               item.nr_seq_conta_proc,
               item.nr_seq_conta_mat,
               item.nr_seq_proc_partic
          FROM w_pls_analise_glosa_ocor item
         WHERE item.nr_seq_conta = conta_p
           AND item.nr_seq_analise = analise_p
           AND (
               item.nr_seq_ocorrencia IS NULL
               OR EXISTS (
                   SELECT 1
                     FROM interface_ocorrencia_config configuracao
                    WHERE configuracao.nr_seq_ocorrencia = item.nr_seq_ocorrencia
                      AND configuracao.ie_tipo_ocorrencia = 'A'
                      AND configuracao.ie_habilitado = 'S'
               )
           )
         ORDER BY item.cd_ocorrencia,
                  item.nr_sequencia;
    END;

    PROCEDURE obter_observacao_glosa_ocorrencia (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        ocorrencia_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
      /* O/D selecionam, respectivamente, a observação e a documentação do cliente no Tasy. */
      OPEN c1 FOR
        SELECT CASE
                   WHEN item.nr_seq_ocor_benef IS NULL THEN
                       pls_obter_doc_obs_glosa_oc('G', item.nr_seq_conta_glosa, 'O')
                   ELSE
                       pls_obter_doc_obs_glosa_oc('O', item.nr_seq_ocor_benef, 'O')
               END ds_observacao,
               CASE
                   WHEN item.nr_seq_ocor_benef IS NULL THEN
                       pls_obter_doc_obs_glosa_oc('G', item.nr_seq_conta_glosa, 'D')
                   ELSE
                       pls_obter_doc_obs_glosa_oc('O', item.nr_seq_ocor_benef, 'D')
               END ds_documentacao_cliente
          FROM w_pls_analise_glosa_ocor item
         WHERE item.nr_sequencia = ocorrencia_p
           AND item.nr_seq_analise = analise_p
           AND item.nr_seq_conta = conta_p;
    END;

END interface_auditoria_ocorrencias_pck;
/
