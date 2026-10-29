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
    /* Busca auditoria ativa mais recente por guia e seus vínculos de itens/ocorrências. */
    PROCEDURE OBTER_STATUS_AUDITORIA_GUIA(p_nr_seq_segurado IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Registra ou desfaz a decisão de um item da guia, preservando o fluxo Tasy. */
    PROCEDURE SALVAR_DECISAO_ITEM(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_qt_autorizada IN NUMBER,
        p_ds_justificativa IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    );
    PROCEDURE DESFAZER_DECISAO_ITEM(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    );
    /* Atualiza status de uma ocorrência da auditoria ativa da guia e valida o retorno Tasy. */
    PROCEDURE ATUALIZAR_STATUS_OCORRENCIA(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_nr_seq_ocorrencia IN NUMBER,
        p_ie_tipo_ocorrencia IN VARCHAR2,
        p_ie_ativa IN VARCHAR2,
        p_nr_seq_grupo IN NUMBER,
        p_nm_usuario IN VARCHAR2
    );
END interface_auditoria_autorizacoes_pck;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_autorizacoes_pck AS
    PROCEDURE validar_item_decisao(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_ie_exige_decisao IN VARCHAR2,
        p_ie_tem_decisao OUT VARCHAR2,
        p_qt_solicitada OUT NUMBER
    ) IS
        status_guia VARCHAR2(10);
        dt_autorizacao DATE;
        dt_liberacao DATE;
        tipo_item VARCHAR2(20) := UPPER(TRIM(p_ie_tipo_item));
    BEGIN
        IF tipo_item = 'PROCEDIMENTO' THEN
            SELECT guia.ie_status, guia.dt_autorizacao, item.dt_liberacao, item.qt_solicitada
              INTO status_guia, dt_autorizacao, dt_liberacao, p_qt_solicitada
              FROM pls_guia_plano_proc item
              JOIN pls_guia_plano guia ON guia.nr_sequencia = item.nr_seq_guia
             WHERE item.nr_sequencia = p_nr_seq_item
               AND item.nr_seq_guia = p_nr_seq_guia
               AND guia.nr_seq_segurado = p_nr_seq_segurado;
        ELSIF tipo_item = 'MATERIAL' THEN
            SELECT guia.ie_status, guia.dt_autorizacao, item.dt_liberacao, item.qt_solicitada
              INTO status_guia, dt_autorizacao, dt_liberacao, p_qt_solicitada
              FROM pls_guia_plano_mat item
              JOIN pls_guia_plano guia ON guia.nr_sequencia = item.nr_seq_guia
             WHERE item.nr_sequencia = p_nr_seq_item
               AND item.nr_seq_guia = p_nr_seq_guia
               AND guia.nr_seq_segurado = p_nr_seq_segurado;
        ELSE
            RAISE_APPLICATION_ERROR(-20961, 'Tipo de item inválido.');
        END IF;

        p_ie_tem_decisao := CASE WHEN dt_liberacao IS NULL THEN 'N' ELSE 'S' END;
        IF dt_autorizacao IS NOT NULL AND NVL(status_guia, 'X') <> '2' THEN
            RAISE_APPLICATION_ERROR(-20962, 'A guia já foi autorizada e não aceita alteração das decisões dos itens.');
        END IF;
        IF p_ie_exige_decisao = 'S' AND p_ie_tem_decisao = 'N' THEN
            RAISE_APPLICATION_ERROR(-20963, 'O item não possui uma decisão para desfazer.');
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20964, 'O item não pertence a uma guia deste beneficiário.');
    END validar_item_decisao;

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

    PROCEDURE OBTER_STATUS_AUDITORIA_GUIA(p_nr_seq_segurado IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            WITH auditorias_ativas AS (
                SELECT auditoria.nr_sequencia,
                       auditoria.nr_seq_guia,
                       ROW_NUMBER() OVER (
                           PARTITION BY auditoria.nr_seq_guia
                           ORDER BY auditoria.nr_sequencia DESC
                       ) ordem
                  FROM pls_auditoria auditoria
                 WHERE auditoria.nr_seq_segurado = p_nr_seq_segurado
                   AND auditoria.dt_liberacao IS NULL
            )
            SELECT auditoria.nr_seq_guia,
                   auditoria.nr_sequencia nr_seq_auditoria,
                   item.nr_sequencia nr_seq_aud_item,
                   item.nr_seq_proc_origem,
                   item.nr_seq_mat_origem,
                   ocorrencia.nr_seq_glosa,
                   ocorrencia.nr_seq_ocorrencia_benef,
                   ocorrencia.ie_status
              FROM auditorias_ativas auditoria
              JOIN pls_auditoria_item item
                ON item.nr_seq_auditoria = auditoria.nr_sequencia
              LEFT JOIN pls_analise_ocor_glosa_aut ocorrencia
                ON ocorrencia.nr_seq_aud_item = item.nr_sequencia
             WHERE auditoria.ordem = 1;
    END OBTER_STATUS_AUDITORIA_GUIA;

    PROCEDURE SALVAR_DECISAO_ITEM(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_qt_autorizada IN NUMBER,
        p_ds_justificativa IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    ) IS
        tem_decisao VARCHAR2(1);
        quantidade_solicitada NUMBER;
        tipo_tasy NUMBER;
        tipo_quantidade VARCHAR2(1);
    BEGIN
        IF TRIM(p_ds_justificativa) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20965, 'Informe a justificativa da decisão.');
        END IF;
        validar_item_decisao(
            p_nr_seq_segurado, p_nr_seq_guia, p_nr_seq_item, p_ie_tipo_item,
            'N', tem_decisao, quantidade_solicitada
        );
        IF NVL(quantidade_solicitada, 0) <= 0 THEN
            RAISE_APPLICATION_ERROR(-20966, 'O item não possui quantidade solicitada válida.');
        END IF;
        IF p_qt_autorizada IS NULL
           OR p_qt_autorizada < 0
           OR p_qt_autorizada > quantidade_solicitada THEN
            RAISE_APPLICATION_ERROR(-20967, 'A quantidade autorizada não pode exceder a quantidade solicitada.');
        END IF;

        IF UPPER(TRIM(p_ie_tipo_item)) = 'PROCEDIMENTO' THEN
            tipo_tasy := 1;
            tipo_quantidade := 'P';
        ELSE
            tipo_tasy := 2;
            tipo_quantidade := 'M';
        END IF;

        IF tem_decisao = 'S' THEN
            pls_desfazer_auditoria_item(p_nr_seq_item, tipo_tasy, p_nm_usuario);
        END IF;
        IF p_qt_autorizada > 0 THEN
            pls_alterar_qt_autorizada(p_nr_seq_item, p_qt_autorizada, tipo_quantidade, p_nm_usuario);
        END IF;
        pls_guia_item_lib_auditoria(
            p_nr_seq_item,
            tipo_tasy,
            NULL,
            TRIM(p_ds_justificativa),
            CASE WHEN p_qt_autorizada > 0 THEN 'P' ELSE 'M' END,
            p_nm_usuario
        );
    END SALVAR_DECISAO_ITEM;

    PROCEDURE DESFAZER_DECISAO_ITEM(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    ) IS
        tem_decisao VARCHAR2(1);
        quantidade_solicitada NUMBER;
        tipo_tasy NUMBER;
    BEGIN
        validar_item_decisao(
            p_nr_seq_segurado, p_nr_seq_guia, p_nr_seq_item, p_ie_tipo_item,
            'S', tem_decisao, quantidade_solicitada
        );
        tipo_tasy := CASE WHEN UPPER(TRIM(p_ie_tipo_item)) = 'PROCEDIMENTO' THEN 1 ELSE 2 END;
        pls_desfazer_auditoria_item(p_nr_seq_item, tipo_tasy, p_nm_usuario);
    END DESFAZER_DECISAO_ITEM;

    PROCEDURE ATUALIZAR_STATUS_OCORRENCIA(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_nr_seq_ocorrencia IN NUMBER,
        p_ie_tipo_ocorrencia IN VARCHAR2,
        p_ie_ativa IN VARCHAR2,
        p_nr_seq_grupo IN NUMBER,
        p_nm_usuario IN VARCHAR2
    ) IS
        tabela_item VARCHAR2(40);
        coluna_origem_item VARCHAR2(40);
        tabela_ocorrencia VARCHAR2(40);
        coluna_item_origem VARCHAR2(40);
        coluna_ocorrencia_origem VARCHAR2(40);
        nr_seq_aud_item NUMBER;
        ie_status_atual VARCHAR2(10);
        ie_status_alvo VARCHAR2(1) := CASE WHEN p_ie_ativa = 'S' THEN 'N' ELSE 'L' END;
        sql_texto VARCHAR2(4000);
    BEGIN
        IF p_ie_ativa IS NULL OR UPPER(TRIM(p_ie_ativa)) NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20971, 'Item ou tipo de ocorrência inválido.');
        END IF;

        IF UPPER(TRIM(p_ie_tipo_item)) = 'PROCEDIMENTO' THEN
            tabela_item := 'pls_guia_plano_proc';
            coluna_origem_item := 'nr_seq_proc_origem';
            coluna_item_origem := CASE WHEN UPPER(TRIM(p_ie_tipo_ocorrencia)) = 'G' THEN 'nr_seq_guia_proc' ELSE 'nr_seq_proc' END;
        ELSIF UPPER(TRIM(p_ie_tipo_item)) = 'MATERIAL' THEN
            tabela_item := 'pls_guia_plano_mat';
            coluna_origem_item := 'nr_seq_mat_origem';
            coluna_item_origem := CASE WHEN UPPER(TRIM(p_ie_tipo_ocorrencia)) = 'G' THEN 'nr_seq_guia_mat' ELSE 'nr_seq_mat' END;
        ELSE
            RAISE_APPLICATION_ERROR(-20971, 'Item ou tipo de ocorrência inválido.');
        END IF;

        IF UPPER(TRIM(p_ie_tipo_ocorrencia)) = 'G' THEN
            tabela_ocorrencia := 'pls_guia_glosa';
            coluna_ocorrencia_origem := 'nr_seq_glosa';
        ELSIF UPPER(TRIM(p_ie_tipo_ocorrencia)) = 'O' THEN
            tabela_ocorrencia := 'pls_ocorrencia_benef';
            coluna_ocorrencia_origem := 'nr_seq_ocorrencia_benef';
        ELSE
            RAISE_APPLICATION_ERROR(-20971, 'Item ou tipo de ocorrência inválido.');
        END IF;

        sql_texto := 'SELECT MAX(audit_item.nr_sequencia) '
                  || 'FROM pls_auditoria audit_hdr '
                  || 'JOIN pls_auditoria_item audit_item ON audit_item.nr_seq_auditoria = audit_hdr.nr_sequencia '
                  || 'JOIN pls_analise_ocor_glosa_aut audit_occurrence ON audit_occurrence.nr_seq_aud_item = audit_item.nr_sequencia '
                  || 'JOIN ' || tabela_ocorrencia || ' source_occurrence '
                  || 'ON source_occurrence.nr_sequencia = :occurrence_sequence '
                  || 'AND source_occurrence.' || coluna_item_origem || ' = :item_sequence '
                  || 'JOIN ' || tabela_item || ' source_item '
                  || 'ON source_item.nr_sequencia = :item_sequence AND source_item.nr_seq_guia = :guide_sequence '
                  || 'WHERE audit_hdr.nr_seq_guia = :guide_sequence '
                  || 'AND audit_hdr.nr_seq_segurado = :beneficiary_id AND audit_hdr.dt_liberacao IS NULL '
                  || 'AND audit_hdr.nr_sequencia = (SELECT MAX(active_audit.nr_sequencia) '
                  || 'FROM pls_auditoria active_audit WHERE active_audit.nr_seq_guia = :guide_sequence '
                  || 'AND active_audit.nr_seq_segurado = :beneficiary_id AND active_audit.dt_liberacao IS NULL) '
                  || 'AND audit_item.' || coluna_origem_item || ' = :item_sequence '
                  || 'AND audit_occurrence.' || coluna_ocorrencia_origem || ' = :occurrence_sequence';
        EXECUTE IMMEDIATE sql_texto INTO nr_seq_aud_item
            USING p_nr_seq_ocorrencia, p_nr_seq_item, p_nr_seq_item, p_nr_seq_guia,
                  p_nr_seq_guia, p_nr_seq_segurado, p_nr_seq_guia, p_nr_seq_segurado,
                  p_nr_seq_item, p_nr_seq_ocorrencia;

        IF nr_seq_aud_item IS NULL THEN
            RAISE_APPLICATION_ERROR(-20972, 'Não foi encontrada uma ocorrência analisável em uma auditoria ativa desta guia.');
        END IF;

        pls_atualizar_status_item_aud(nr_seq_aud_item, p_nr_seq_grupo, ie_status_alvo, 'I', p_nm_usuario);

        sql_texto := 'SELECT MAX(ie_status) FROM pls_analise_ocor_glosa_aut '
                  || 'WHERE nr_seq_aud_item = :audit_item_sequence '
                  || 'AND ' || coluna_ocorrencia_origem || ' = :occurrence_sequence';
        EXECUTE IMMEDIATE sql_texto INTO ie_status_atual USING nr_seq_aud_item, p_nr_seq_ocorrencia;
        IF UPPER(TRIM(ie_status_atual)) <> ie_status_alvo THEN
            RAISE_APPLICATION_ERROR(-20973, 'O Tasy não aplicou a alteração para o grupo responsável por esta ocorrência.');
        END IF;
    END ATUALIZAR_STATUS_OCORRENCIA;
END interface_auditoria_autorizacoes_pck;
/
