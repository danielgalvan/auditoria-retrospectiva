/* Consulta autorizações vinculadas às guias de uma análise. */
CREATE OR REPLACE PACKAGE interface_auditoria_autorizacoes_pck AS
    /* Carrega as autorizações vinculadas a uma guia e suas guias filhas. */
    PROCEDURE OBTER(p_nr_seq_guia IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Resolve a guia principal associada à conta da auditoria. Mantido para compatibilidade. */
    PROCEDURE OBTER_GUIA_CONTA(p_auditoria IN NUMBER, p_conta IN NUMBER, p_nr_seq_guia OUT NUMBER);
    /* Carrega as autorizações vinculadas a todas as guias da análise. */
    PROCEDURE OBTER_ANALISE(p_auditoria IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Carrega guias, itens e ocorrências de autorização pelo beneficiário. */
    PROCEDURE OBTER_AUDITORIA_ANTECIPADA(
        p_nr_seq_segurado IN NUMBER,
        c_guias OUT SYS_REFCURSOR,
        c_itens OUT SYS_REFCURSOR,
        c_ocorrencias OUT SYS_REFCURSOR
    );
END interface_auditoria_autorizacoes_pck;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_autorizacoes_pck AS
    PROCEDURE OBTER(p_nr_seq_guia IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
        SELECT DECODE(b.ds_biometria, NULL, obter_desc_expressao(943200, NULL), 'Sim'), a.nr_sequencia,
               b.nr_seq_requisicao, a.dt_solicitacao, a.dt_autorizacao,
               (SELECT MAX(x.nr_liminar) FROM pls_req_liminar_judicial x WHERE x.nr_seq_requisicao=b.nr_seq_requisicao),
               DECODE(SUBSTR(pls_obter_se_lote_anexo_guia(a.nr_sequencia),1,1),'S','Sim',obter_desc_expressao(943200,NULL)),
               a.dt_validade_senha
          FROM pls_guia_plano a LEFT JOIN pls_execucao_requisicao b ON b.nr_seq_guia=a.nr_sequencia
         WHERE (a.nr_sequencia=p_nr_seq_guia OR a.nr_seq_guia_principal=p_nr_seq_guia)
           AND a.ie_status <> '3'
         ORDER BY 1;
    END;

    PROCEDURE OBTER_GUIA_CONTA(p_auditoria IN NUMBER, p_conta IN NUMBER, p_nr_seq_guia OUT NUMBER) IS
    BEGIN
        SELECT nr_seq_guia INTO p_nr_seq_guia
          FROM pls_conta
         WHERE nr_sequencia=p_conta
           AND nr_seq_analise=p_auditoria;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN p_nr_seq_guia := NULL;
    END;

    PROCEDURE OBTER_ANALISE(p_auditoria IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
        SELECT DECODE(b.ds_biometria, NULL, obter_desc_expressao(943200, NULL), 'Sim'), a.nr_sequencia,
               b.nr_seq_requisicao, a.dt_solicitacao, a.dt_autorizacao,
               (SELECT MAX(x.nr_liminar) FROM pls_req_liminar_judicial x WHERE x.nr_seq_requisicao=b.nr_seq_requisicao),
               DECODE(SUBSTR(pls_obter_se_lote_anexo_guia(a.nr_sequencia),1,1),'S','Sim',obter_desc_expressao(943200,NULL)),
               a.dt_validade_senha
          FROM pls_guia_plano a LEFT JOIN pls_execucao_requisicao b ON b.nr_seq_guia=a.nr_sequencia
         WHERE EXISTS (
                 SELECT 1
                   FROM pls_conta conta
                  WHERE conta.nr_seq_analise=p_auditoria
                    AND conta.nr_seq_guia IS NOT NULL
                    AND (
                         a.nr_sequencia=conta.nr_seq_guia
                         OR a.nr_seq_guia_principal=conta.nr_seq_guia
                    )
               )
           AND a.ie_status <> '3'
         ORDER BY a.nr_sequencia;
    END;

    PROCEDURE OBTER_AUDITORIA_ANTECIPADA(
        p_nr_seq_segurado IN NUMBER,
        c_guias OUT SYS_REFCURSOR,
        c_itens OUT SYS_REFCURSOR,
        c_ocorrencias OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN c_guias FOR
        SELECT a.nr_sequencia,
               a.cd_guia,
               a.cd_guia_prestador,
               a.ie_tipo_guia,
               a.dt_solicitacao,
               a.dt_autorizacao,
               a.dt_emissao,
               a.dt_validade_senha,
               SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'N'), 1, 255)
                   nm_prestador_solicitante,
               a.ie_status
          FROM pls_guia_plano a
         WHERE a.nr_seq_segurado = p_nr_seq_segurado
         ORDER BY a.nr_sequencia;

        OPEN c_itens FOR
        SELECT item.nr_seq_guia,
               item.nr_sequencia,
               item.ie_tipo_item,
               item.cd_tabela,
               item.cd_item,
               item.ds_item,
               item.categoria,
               item.qt_solicitada,
               item.qt_autorizada,
               item.dt_liberacao,
               item.nm_usuario_liberacao,
               item.ie_status,
               item.nr_seq_item_origem,
               item.ie_origem_item
          FROM (
                SELECT proc.nr_seq_guia,
                       proc.nr_sequencia,
                       'PROCEDIMENTO' ie_tipo_item,
                       NVL(tabela_proc.ds_tabela,
                           NVL(proc.cd_tipo_tabela_imp, proc.ie_tipo_tabela)) cd_tabela,
                       NVL(TO_CHAR(proc.cd_procedimento_imp), TO_CHAR(proc.cd_procedimento)) cd_item,
                       NVL(proc.ds_procedimento_imp, procedimento.ds_procedimento) ds_item,
                       CASE
                           WHEN procedimento.nr_seq_grupo_rec = (
                               SELECT TO_NUMBER(config.vl_configuracao)
                                 FROM interface_configuracao config
                                WHERE config.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
                           ) THEN 'Honorários'
                           WHEN proc.nr_seq_pacote IS NOT NULL
                             OR procedimento.cd_tipo_procedimento = 142 THEN 'Pacotes'
                           WHEN procedimento.cd_tipo_procedimento = 37 THEN 'Diárias'
                           WHEN procedimento.cd_tipo_procedimento = 38 THEN 'Taxas'
                           WHEN procedimento.cd_tipo_procedimento = 39 THEN 'Gases'
                           WHEN procedimento.cd_tipo_procedimento = 80 THEN 'Proc. hemoterápicos'
                           ELSE 'Procedimentos'
                       END categoria,
                       proc.qt_solicitada,
                       proc.qt_autorizada,
                       proc.dt_liberacao,
                       proc.nm_usuario_liberacao,
                       proc.ie_status,
                       proc.nr_sequencia nr_seq_item_origem,
                       'PROCEDIMENTO' ie_origem_item
                  FROM pls_guia_plano_proc proc
                  LEFT JOIN procedimento
                    ON procedimento.cd_procedimento = proc.cd_procedimento
                   AND procedimento.ie_origem_proced = proc.ie_origem_proced
                  LEFT JOIN tiss_tipo_tabela tabela_proc
                    ON tabela_proc.cd_tabela_xml = NVL(proc.cd_tipo_tabela_imp, proc.ie_tipo_tabela)
                 WHERE EXISTS (
                       SELECT 1
                         FROM pls_guia_plano guia
                        WHERE guia.nr_sequencia = proc.nr_seq_guia
                          AND guia.nr_seq_segurado = p_nr_seq_segurado
                 )
                UNION ALL
                SELECT mat.nr_seq_guia,
                       mat.nr_sequencia,
                       'MATERIAL' ie_tipo_item,
                       NVL(tabela_mat.ds_tabela, mat.cd_tipo_tabela_imp) cd_tabela,
                       NVL(mat.cd_material_imp, TO_CHAR(NVL(mat.cd_material, mat.nr_seq_material))) cd_item,
                       NVL(mat.ds_material_imp, material.ds_material) ds_item,
                       CASE material.ie_tipo_despesa
                           WHEN '1' THEN 'Gases'
                           WHEN '2' THEN 'Medicamentos'
                           WHEN '3' THEN 'Materiais'
                           WHEN '7' THEN 'OPME'
                           ELSE 'Materiais'
                       END categoria,
                       mat.qt_solicitada,
                       mat.qt_autorizada,
                       mat.dt_liberacao,
                       mat.nm_usuario_liberacao,
                       mat.ie_status,
                       mat.nr_sequencia nr_seq_item_origem,
                       'MATERIAL' ie_origem_item
                  FROM pls_guia_plano_mat mat
                  LEFT JOIN pls_material material
                    ON material.nr_sequencia = mat.nr_seq_material
                  LEFT JOIN tiss_tipo_tabela tabela_mat
                    ON tabela_mat.cd_tabela_xml = mat.cd_tipo_tabela_imp
                 WHERE EXISTS (
                       SELECT 1
                         FROM pls_guia_plano guia
                        WHERE guia.nr_sequencia = mat.nr_seq_guia
                          AND guia.nr_seq_segurado = p_nr_seq_segurado
                 )
          ) item
         ORDER BY item.nr_seq_guia, item.nr_sequencia;

        OPEN c_ocorrencias FOR
        SELECT NVL(
                   ocorrencia.nr_seq_guia,
                   NVL(item_proc.nr_seq_guia, item_mat.nr_seq_guia)
               ) nr_seq_guia,
               ocorrencia.nr_sequencia,
               ocorrencia.ie_tipo,
               ocorrencia.nr_codigo,
               ocorrencia.ds_descricao_glosa_ocor,
               ocorrencia.ds_grupo,
               ocorrencia.ds_observacao,
               ocorrencia.ds_origem_glosa,
               ocorrencia.nr_regra_ocor,
               ocorrencia.ds_msg_externa,
               ocorrencia.ie_vinculo,
               ocorrencia.nr_seq_proc,
               ocorrencia.nr_seq_mat
          FROM pls_guia_glosa_ocorrencia_v ocorrencia
          LEFT JOIN pls_guia_plano_proc item_proc
            ON item_proc.nr_sequencia = ocorrencia.nr_seq_proc
          LEFT JOIN pls_guia_plano_mat item_mat
            ON item_mat.nr_sequencia = ocorrencia.nr_seq_mat
         WHERE EXISTS (
               SELECT 1
                 FROM pls_guia_plano guia
                WHERE guia.nr_sequencia = NVL(
                          ocorrencia.nr_seq_guia,
                          NVL(item_proc.nr_seq_guia, item_mat.nr_seq_guia)
                      )
                  AND guia.nr_seq_segurado = p_nr_seq_segurado
         )
         ORDER BY ocorrencia.nr_seq_guia,
                  ocorrencia.nr_seq_proc NULLS FIRST,
                  ocorrencia.nr_seq_mat NULLS FIRST,
                  ocorrencia.ie_tipo,
                  ocorrencia.nr_sequencia;
    END;
END interface_auditoria_autorizacoes_pck;
/
