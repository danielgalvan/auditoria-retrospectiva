/* Consultas de honorários e participantes de procedimentos. */
CREATE OR REPLACE PACKAGE interface_auditoria_honorarios_pck AS
    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_honorarios_participantes (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_vias_acesso (c1 OUT SYS_REFCURSOR);
    PROCEDURE alterar_via_acesso (
        analise_p IN NUMBER,
        transacao_p IN NUMBER,
        conta_p IN NUMBER,
        conta_proc_p IN NUMBER,
        grupo_p IN NUMBER,
        estabelecimento_p IN NUMBER,
        via_acesso_p IN VARCHAR2,
        usuario_p IN VARCHAR2
    );
END interface_auditoria_honorarios_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_honorarios_pck AS

    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT a.nr_sequencia nr_seq_honorario,
               a.nr_seq_conta,
               COALESCE(guia.cd_guia, conta.cd_guia, TO_CHAR(a.nr_seq_guia)) cd_guia,
               a.nr_seq_conta_proc,
               procedimento_conta_item.ie_via_acesso cd_via_acesso,
               SUBSTR(obter_valor_dominio(1268, procedimento_conta_item.ie_via_acesso), 1, 255) ds_via_acesso,
               SUBSTR(obter_valor_dominio(1834, procedimento_conta_item.ie_tecnica_utilizada), 1, 255) ds_tecnica_utilizada,
               a.cd_procedimento,
               a.ds_item ds_procedimento,
               a.nm_prestador_exec,
               a.cd_grau_partic_tiss,
               a.ds_grau_partic,
               a.nr_seq_proc_partic,
               a.qt_apresentada,
               a.qt_liberado,
               CASE
                 WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L') THEN NVL(a.qt_apresentada, 0)
                 ELSE 0
               END qt_resumo_item_cobrado,
               CASE
                 WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L') THEN
                   NVL(a.qt_apresentada, 0) - NVL(a.qt_liberado, 0)
                 ELSE 0
               END qt_resumo_item_glosado,
               CASE
                 WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L') THEN NVL(a.qt_liberado, 0)
                 ELSE 0
               END qt_resumo_item_autorizado,
               GREATEST(
                   0,
                   NVL(a.qt_apresentada, 0)
                   - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                          THEN NVL(a.qt_apresentada, 0) - NVL(a.qt_liberado, 0)
                          ELSE 0 END
                   - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                          THEN NVL(a.qt_liberado, 0)
                          ELSE 0 END
               ) qt_item_pendente,
               CASE
                 WHEN NVL(a.qt_apresentada, 0)
                   - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                          THEN NVL(a.qt_apresentada, 0) - NVL(a.qt_liberado, 0)
                          ELSE 0 END
                   - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                          THEN NVL(a.qt_liberado, 0)
                          ELSE 0 END <= 0 THEN 'S'
                 ELSE 'N'
               END ie_item_analisado,
               NVL(a.vl_liberado_hi, 0) + NVL(a.vl_glosa_hi, 0) vl_apresentado_hi,
               NVL(a.vl_glosa_hi, 0) vl_glosa_hi,
               NVL(a.vl_liberado_hi, 0) vl_liberado_hi,
               (SELECT COUNT(1)
                  FROM pls_ocorrencia_benef o
                 WHERE o.nr_seq_conta_proc = a.nr_seq_conta_proc
                   AND NVL(o.nr_seq_proc_partic, -1) = NVL(a.nr_seq_proc_partic, -1)
                   AND (o.nr_seq_ocorrencia IS NULL OR EXISTS (
                       SELECT 1
                         FROM interface_ocorrencia_config configuracao
                        WHERE configuracao.nr_seq_ocorrencia = o.nr_seq_ocorrencia
                          AND configuracao.ie_tipo_ocorrencia = 'A'
                          AND configuracao.ie_habilitado = 'S'
                   ))) qt_ocorrencias
          FROM w_pls_analise_item a
          INNER JOIN pls_conta conta ON conta.nr_sequencia = a.nr_seq_conta
          LEFT JOIN pls_conta_proc procedimento_conta_item
            ON procedimento_conta_item.nr_sequencia = a.nr_seq_conta_proc
          LEFT JOIN pls_guia_plano guia ON guia.nr_sequencia = COALESCE(a.nr_seq_guia, conta.nr_seq_guia)
         WHERE a.nr_seq_analise = analise_p
           AND a.nr_id_transacao = transacao_p
           AND a.ie_tipo_despesa = '1'
           AND a.ie_tipo_linha = 'IC'
           AND a.nr_seq_conta_proc IS NOT NULL
           AND EXISTS (
               SELECT 1
                 FROM pls_conta_proc procedimento_conta
                 JOIN procedimento proc
                   ON proc.cd_procedimento = procedimento_conta.cd_procedimento
                WHERE procedimento_conta.nr_sequencia = a.nr_seq_conta_proc
                  AND proc.nr_seq_grupo_rec = (
                      SELECT TO_NUMBER(configuracao.vl_configuracao)
                        FROM interface_configuracao configuracao
                       WHERE configuracao.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
                  )
           )
         ORDER BY a.nr_ordem_1, a.nr_ordem_2;
    END;

    PROCEDURE obter_honorarios_participantes (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        WITH honorarios AS (
          SELECT a.nr_seq_conta_proc,
                 MIN(a.nr_ordem_1) nr_ordem_1,
                 MIN(a.nr_ordem_2) nr_ordem_2
            FROM w_pls_analise_item a
            JOIN pls_conta_proc procedimento_conta
              ON procedimento_conta.nr_sequencia = a.nr_seq_conta_proc
            JOIN procedimento proc
              ON proc.cd_procedimento = procedimento_conta.cd_procedimento
           WHERE a.nr_seq_analise = analise_p
             AND a.nr_id_transacao = transacao_p
             AND a.ie_tipo_despesa = '1'
             AND a.ie_tipo_linha = 'IC'
             AND a.nr_seq_conta_proc IS NOT NULL
             AND proc.nr_seq_grupo_rec = (
                 SELECT TO_NUMBER(configuracao.vl_configuracao)
                   FROM interface_configuracao configuracao
                  WHERE configuracao.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
             )
           GROUP BY a.nr_seq_conta_proc
        )
        SELECT honorario.nr_seq_conta_proc,
               participante.nr_sequencia nr_seq_participante,
               participante.nr_seq_grau_partic,
               participante.ie_status,
               grau.ds_grau_participacao,
               participante.nm_medico_executor_imp,
               COALESCE(
                 CAST(participante.cd_prestador_imp AS VARCHAR2(40)),
                 CAST(participante.nr_cpf_imp AS VARCHAR2(40)),
                 CAST(participante.cd_cgc_imp AS VARCHAR2(40)),
                 CAST(participante.cd_medico_imp AS VARCHAR2(40))
               ) cd_operadora_cpf,
               COALESCE(conselho.sg_conselho, participante.sg_conselho_imp) sg_conselho,
               CAST(participante.nr_crm_imp AS VARCHAR2(40)) nr_conselho,
               participante.uf_crm_imp uf_conselho,
               cbo.ds_cbo ds_especialidade,
               CAST(cbo.cd_cbo AS VARCHAR2(40)) cd_cbo,
               NVL(glosa.qt_glosa_ativa, 0) qt_glosa_ativa,
               NVL(glosa.qt_glosas_ativas, 0) qt_glosas_ativas
          FROM honorarios honorario
          JOIN pls_proc_participante participante
            ON participante.nr_seq_conta_proc = honorario.nr_seq_conta_proc
          LEFT JOIN (
              SELECT nr_seq_conta_proc,
                     nr_seq_proc_partic,
                     MAX(CASE
                           WHEN NVL(ie_situacao, 'A') = 'A' THEN NVL(qt_glosa, 0)
                         END) qt_glosa_ativa,
                     COUNT(CASE
                             WHEN NVL(ie_situacao, 'A') = 'A' THEN 1
                           END) qt_glosas_ativas
                FROM pls_conta_glosa
               WHERE nr_seq_proc_partic IS NOT NULL
               GROUP BY nr_seq_conta_proc,
                        nr_seq_proc_partic
          ) glosa
            ON glosa.nr_seq_conta_proc = participante.nr_seq_conta_proc
           AND glosa.nr_seq_proc_partic = participante.nr_sequencia
          LEFT JOIN pls_grau_participacao grau
            ON grau.nr_sequencia = participante.nr_seq_grau_partic
          LEFT JOIN conselho_profissional conselho
            ON conselho.nr_sequencia = participante.nr_seq_conselho
          LEFT JOIN cbo_saude cbo
            ON cbo.nr_sequencia = participante.nr_seq_cbo_saude
         ORDER BY honorario.nr_ordem_1,
                  honorario.nr_ordem_2,
                  participante.nr_seq_grau_partic,
                  participante.nr_sequencia;
    END;

    PROCEDURE obter_vias_acesso (c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT a.vl_dominio codigo,
               SUBSTR(a.ds_valor_dominio, 1, 255) descricao
          FROM valor_dominio_v a
         WHERE a.cd_dominio = 1268
           AND a.vl_dominio <> 'B'
           AND a.ie_situacao = 'A'
         ORDER BY 2;
    END obter_vias_acesso;

    PROCEDURE alterar_via_acesso (
        analise_p IN NUMBER,
        transacao_p IN NUMBER,
        conta_p IN NUMBER,
        conta_proc_p IN NUMBER,
        grupo_p IN NUMBER,
        estabelecimento_p IN NUMBER,
        via_acesso_p IN VARCHAR2,
        usuario_p IN VARCHAR2
    ) IS
        quantidade_p NUMBER;
    BEGIN
      SELECT COUNT(1)
        INTO quantidade_p
        FROM valor_dominio_v
       WHERE cd_dominio = 1268
         AND vl_dominio <> 'B'
         AND ie_situacao = 'A'
         AND vl_dominio = via_acesso_p;

      IF quantidade_p = 0 THEN
        RAISE_APPLICATION_ERROR(-20981, 'A via de acesso selecionada não está disponível.');
      END IF;

      SELECT COUNT(1)
        INTO quantidade_p
        FROM w_pls_analise_item item
        JOIN pls_conta_proc procedimento_conta
          ON procedimento_conta.nr_sequencia = item.nr_seq_conta_proc
        JOIN procedimento proc
          ON proc.cd_procedimento = procedimento_conta.cd_procedimento
        JOIN interface_configuracao configuracao
          ON configuracao.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
         AND proc.nr_seq_grupo_rec = TO_NUMBER(configuracao.vl_configuracao)
       WHERE item.nr_seq_analise = analise_p
         AND item.nr_id_transacao = transacao_p
         AND item.nr_seq_conta = conta_p
         AND item.nr_seq_conta_proc = conta_proc_p
         AND item.ie_tipo_despesa = '1'
         AND item.ie_tipo_linha = 'IC';

      IF quantidade_p = 0 THEN
        RAISE_APPLICATION_ERROR(-20982, 'O procedimento não pertence aos honorários desta análise.');
      END IF;

      pls_alterar_via_acesso_manual(
          conta_proc_p,
          analise_p,
          grupo_p,
          via_acesso_p,
          estabelecimento_p,
          usuario_p
      );
    END alterar_via_acesso;

END interface_auditoria_honorarios_pck;
/
