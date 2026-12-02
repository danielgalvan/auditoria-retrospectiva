/* Consulta autorizações vinculadas às guias de uma análise. */
CREATE OR REPLACE PACKAGE interface_auditoria_autorizacoes_pck AS
    /* Carrega as autorizações vinculadas a uma guia e suas guias filhas. */
    PROCEDURE OBTER(p_nr_seq_guia IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Resolve a guia principal associada à conta da auditoria. Mantido para compatibilidade. */
    PROCEDURE OBTER_GUIA_CONTA(p_auditoria IN NUMBER, p_conta IN NUMBER, p_nr_seq_guia OUT NUMBER);
    /* Carrega as autorizações vinculadas a todas as guias da análise. */
    PROCEDURE OBTER_ANALISE(p_auditoria IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Dados exibidos no detalhe de autorização da auditoria. */
    PROCEDURE OBTER_AUTORIZACOES_FICHA(p_auditoria IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Carrega guias Tasy ativas e decisões próprias da interface para a análise. */
    PROCEDURE OBTER_AUDITORIA_ANTECIPADA(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_segurado IN NUMBER,
        c_guias OUT SYS_REFCURSOR,
        c_itens OUT SYS_REFCURSOR,
        c_ocorrencias OUT SYS_REFCURSOR,
        c_glosas OUT SYS_REFCURSOR
    );
    /* Recupera decisões finalizadas de itens de guia vinculados a itens da conta faturada. */
    PROCEDURE OBTER_DECISAO_COBRANCA(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_conta IN NUMBER,
        p_nr_seq_conta_proc IN NUMBER,
        p_nr_seq_conta_mat IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE SALVAR_DECISAO_COBRANCA(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_conta IN NUMBER,
        p_nr_seq_conta_proc IN NUMBER,
        p_nr_seq_conta_mat IN NUMBER,
        p_nr_seq_analise_origem IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item_guia IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_qt_autorizada IN NUMBER,
        p_ds_justificativa IN VARCHAR2,
        p_glosas_json IN CLOB,
        p_nm_usuario IN VARCHAR2
    );
    /* Registra decisão e várias glosas no armazenamento da interface. */
    PROCEDURE SALVAR_DECISAO_ITEM(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_qt_autorizada IN NUMBER,
        p_ds_justificativa IN VARCHAR2,
        p_glosas_json IN CLOB,
        p_nm_usuario IN VARCHAR2
    );
    PROCEDURE DESFAZER_DECISAO_ITEM(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    );
    PROCEDURE FINALIZAR_ANALISE(p_nr_seq_analise IN NUMBER, p_nm_usuario IN VARCHAR2);
    PROCEDURE REABRIR_ANALISE(p_nr_seq_analise IN NUMBER);
END interface_auditoria_autorizacoes_pck;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_autorizacoes_pck AS
    PROCEDURE validar_item_decisao(
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_qt_solicitada OUT NUMBER
    ) IS
        status_guia VARCHAR2(10);
        tipo_item VARCHAR2(20) := UPPER(TRIM(p_ie_tipo_item));
    BEGIN
        IF tipo_item = 'PROCEDIMENTO' THEN
            SELECT guia.ie_status, item.qt_solicitada
              INTO status_guia, p_qt_solicitada
              FROM pls_guia_plano_proc item
              JOIN pls_guia_plano guia ON guia.nr_sequencia = item.nr_seq_guia
             WHERE item.nr_sequencia = p_nr_seq_item
               AND item.nr_seq_guia = p_nr_seq_guia
               AND guia.nr_seq_segurado = p_nr_seq_segurado;
        ELSIF tipo_item = 'MATERIAL' THEN
            SELECT guia.ie_status, item.qt_solicitada
              INTO status_guia, p_qt_solicitada
              FROM pls_guia_plano_mat item
              JOIN pls_guia_plano guia ON guia.nr_sequencia = item.nr_seq_guia
             WHERE item.nr_sequencia = p_nr_seq_item
               AND item.nr_seq_guia = p_nr_seq_guia
               AND guia.nr_seq_segurado = p_nr_seq_segurado;
        ELSE
            RAISE_APPLICATION_ERROR(-20961, 'Tipo de item inválido.');
        END IF;

        IF NVL(status_guia, 'X') <> '1' THEN
            RAISE_APPLICATION_ERROR(-20962, 'A guia não está mais disponível para a auditoria antecipada.');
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

    PROCEDURE OBTER_AUTORIZACOES_FICHA(p_auditoria IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
        SELECT DECODE(requisicao.ds_biometria, NULL,
                      obter_desc_expressao(943200, NULL), 'Sim'),
               guia.cd_guia,
               requisicao.nr_seq_requisicao,
               guia.dt_solicitacao,
               guia.dt_autorizacao,
               (SELECT MAX(liminar.nr_liminar)
                  FROM pls_req_liminar_judicial liminar
                 WHERE liminar.nr_seq_requisicao = requisicao.nr_seq_requisicao),
               DECODE(SUBSTR(pls_obter_se_lote_anexo_guia(guia.nr_sequencia), 1, 1),
                      'S', 'Sim', obter_desc_expressao(943200, NULL)),
               guia.dt_validade_senha
          FROM pls_guia_plano guia
          LEFT JOIN pls_execucao_requisicao requisicao
            ON requisicao.nr_seq_guia = guia.nr_sequencia
         WHERE EXISTS (
                 SELECT 1
                   FROM pls_conta conta
                  WHERE conta.nr_seq_analise = p_auditoria
                    AND conta.nr_seq_guia IS NOT NULL
                    AND (guia.nr_sequencia = conta.nr_seq_guia
                         OR guia.nr_seq_guia_principal = conta.nr_seq_guia)
               )
           AND guia.ie_status <> '3'
         ORDER BY guia.nr_sequencia;
    END;

    PROCEDURE OBTER_AUDITORIA_ANTECIPADA(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_segurado IN NUMBER,
        c_guias OUT SYS_REFCURSOR,
        c_itens OUT SYS_REFCURSOR,
        c_ocorrencias OUT SYS_REFCURSOR,
        c_glosas OUT SYS_REFCURSOR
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
               SUBSTR(obter_valor_dominio(1747, a.ie_status), 1, 255)
                   ds_status,
               a.ie_status,
               decisao.nr_seq_analise nr_seq_analise_decisao,
               (SELECT MAX(usuario.ds_usuario)
                  FROM usuario
                 WHERE UPPER(TRIM(usuario.nm_usuario)) = UPPER(TRIM(
                       CASE WHEN decisao.ie_finalizada = 'S'
                            THEN decisao.nm_usuario_finalizacao
                            ELSE decisao.nm_usuario END
                 ))) ds_usuario_decisao,
               decisao.ie_finalizada
          FROM pls_guia_plano a
          LEFT JOIN (
                SELECT nr_seq_guia, nr_seq_analise, nm_usuario, nm_usuario_finalizacao, ie_finalizada
                  FROM (
                        SELECT decisao.nr_seq_guia,
                               decisao.nr_seq_analise,
                               decisao.nm_usuario,
                               decisao.nm_usuario_finalizacao,
                               decisao.ie_finalizada,
                               ROW_NUMBER() OVER (
                                   PARTITION BY decisao.nr_seq_guia
                                   ORDER BY CASE WHEN decisao.ie_finalizada = 'S' THEN 0 ELSE 1 END,
                                            CASE WHEN decisao.nr_seq_analise = p_nr_seq_analise THEN 0 ELSE 1 END,
                                            decisao.dt_finalizacao DESC NULLS LAST,
                                            decisao.nr_seq_analise DESC
                               ) ordem
                          FROM interface_aud_guia_decisao decisao
                         WHERE decisao.ie_fluxo = 'A'
                           AND (decisao.nr_seq_analise = p_nr_seq_analise OR decisao.ie_finalizada = 'S')
                       )
                 WHERE ordem = 1
          ) decisao ON decisao.nr_seq_guia = a.nr_sequencia
         WHERE a.nr_seq_segurado = p_nr_seq_segurado
           AND a.ie_status = '1'
           AND NOT EXISTS (
               SELECT 1
                 FROM pls_conta conta
                WHERE conta.nr_seq_analise = p_nr_seq_analise
                  AND conta.nr_seq_guia IS NOT NULL
                  AND (
                      conta.nr_seq_guia = a.nr_sequencia
                      OR a.nr_seq_guia_principal = conta.nr_seq_guia
                  )
           )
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
               NVL(decisao_item.qt_autorizada, 0) qt_autorizada,
               decisao_item.dt_atualizacao dt_liberacao,
               (SELECT MAX(usuario.ds_usuario)
                  FROM usuario
                 WHERE UPPER(TRIM(usuario.nm_usuario)) =
                       UPPER(TRIM(decisao_item.nm_usuario))) ds_usuario_liberacao,
               item.ie_status,
               item.nr_seq_item_origem,
               item.ie_origem_item,
               decisao_item.ds_justificativa,
               decisao.nr_seq_analise nr_seq_analise_decisao,
               (SELECT MAX(usuario.ds_usuario)
                  FROM usuario
                 WHERE UPPER(TRIM(usuario.nm_usuario)) = UPPER(TRIM(
                       CASE WHEN decisao.ie_finalizada = 'S'
                            THEN decisao.nm_usuario_finalizacao
                            ELSE decisao.nm_usuario END
                 ))) ds_usuario_decisao,
               decisao.ie_finalizada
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
                          AND guia.ie_status = '1'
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
                          AND guia.ie_status = '1'
                 )
          ) item
          LEFT JOIN (
                SELECT nr_seq_guia, nr_seq_analise, nm_usuario, nm_usuario_finalizacao, ie_finalizada
                  FROM (
                        SELECT decisao.nr_seq_guia,
                               decisao.nr_seq_analise,
                               decisao.nm_usuario,
                               decisao.nm_usuario_finalizacao,
                               decisao.ie_finalizada,
                               ROW_NUMBER() OVER (
                                   PARTITION BY decisao.nr_seq_guia
                                   ORDER BY CASE WHEN decisao.ie_finalizada = 'S' THEN 0 ELSE 1 END,
                                            CASE WHEN decisao.nr_seq_analise = p_nr_seq_analise THEN 0 ELSE 1 END,
                                            decisao.dt_finalizacao DESC NULLS LAST,
                                            decisao.nr_seq_analise DESC
                               ) ordem
                          FROM interface_aud_guia_decisao decisao
                         WHERE decisao.ie_fluxo = 'A'
                           AND (decisao.nr_seq_analise = p_nr_seq_analise OR decisao.ie_finalizada = 'S')
                       )
                 WHERE ordem = 1
          ) decisao ON decisao.nr_seq_guia = item.nr_seq_guia
          LEFT JOIN interface_aud_guia_item decisao_item
            ON decisao_item.nr_seq_analise = decisao.nr_seq_analise
           AND decisao_item.nr_seq_guia = item.nr_seq_guia
           AND decisao_item.nr_seq_item = item.nr_seq_item_origem
           AND decisao_item.ie_fluxo = 'A'
           AND decisao_item.ie_tipo_item = CASE item.ie_tipo_item WHEN 'PROCEDIMENTO' THEN 'P' ELSE 'M' END
         WHERE NOT EXISTS (
               SELECT 1
                 FROM pls_guia_plano guia
                 JOIN pls_conta conta
                   ON conta.nr_seq_analise = p_nr_seq_analise
                  AND conta.nr_seq_guia IS NOT NULL
                WHERE guia.nr_sequencia = item.nr_seq_guia
                  AND (
                      conta.nr_seq_guia = guia.nr_sequencia
                      OR guia.nr_seq_guia_principal = conta.nr_seq_guia
                  )
         )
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
                  AND NOT EXISTS (
                      SELECT 1
                        FROM pls_conta conta
                       WHERE conta.nr_seq_analise = p_nr_seq_analise
                         AND conta.nr_seq_guia IS NOT NULL
                         AND (
                             conta.nr_seq_guia = guia.nr_sequencia
                             OR guia.nr_seq_guia_principal = conta.nr_seq_guia
                         )
                  )
         )
         ORDER BY ocorrencia.nr_seq_guia,
                  ocorrencia.nr_seq_proc NULLS FIRST,
                  ocorrencia.nr_seq_mat NULLS FIRST,
                  ocorrencia.ie_tipo,
                  ocorrencia.nr_sequencia;

        OPEN c_glosas FOR
            WITH fonte_decisao AS (
                SELECT nr_seq_analise, nr_seq_guia, nr_seq_segurado,
                       nm_usuario, nm_usuario_finalizacao, ie_finalizada
                  FROM (
                        SELECT decisao.nr_seq_analise,
                               decisao.nr_seq_guia,
                               decisao.nr_seq_segurado,
                               decisao.nm_usuario,
                               decisao.nm_usuario_finalizacao,
                               decisao.ie_finalizada,
                               ROW_NUMBER() OVER (
                                   PARTITION BY decisao.nr_seq_guia
                                   ORDER BY CASE WHEN decisao.ie_finalizada = 'S' THEN 0 ELSE 1 END,
                                            CASE WHEN decisao.nr_seq_analise = p_nr_seq_analise THEN 0 ELSE 1 END,
                                            decisao.dt_finalizacao DESC NULLS LAST,
                                            decisao.nr_seq_analise DESC
                               ) ordem
                          FROM interface_aud_guia_decisao decisao
                         WHERE decisao.ie_fluxo = 'A'
                           AND (decisao.nr_seq_analise = p_nr_seq_analise OR decisao.ie_finalizada = 'S')
                       )
                 WHERE ordem = 1
            )
            SELECT glosa.nr_seq_guia,
                   glosa.nr_seq_item,
                   glosa.ie_tipo_item,
                   glosa.nr_seq_motivo_tiss,
                   glosa.cd_motivo_tiss,
                   glosa.ds_motivo_tiss,
                   decisao.nr_seq_analise nr_seq_analise_decisao,
                   (SELECT MAX(usuario.ds_usuario)
                      FROM usuario
                     WHERE UPPER(TRIM(usuario.nm_usuario)) = UPPER(TRIM(
                           CASE WHEN decisao.ie_finalizada = 'S'
                                THEN decisao.nm_usuario_finalizacao
                                ELSE decisao.nm_usuario END
                     ))) ds_usuario_decisao,
                   decisao.ie_finalizada
              FROM fonte_decisao decisao
              JOIN interface_aud_guia_item item
                ON item.nr_seq_analise = decisao.nr_seq_analise
               AND item.nr_seq_guia = decisao.nr_seq_guia
               AND item.ie_fluxo = 'A'
              JOIN interface_aud_guia_glosa glosa
                ON glosa.nr_seq_analise = item.nr_seq_analise
               AND glosa.nr_seq_guia = item.nr_seq_guia
               AND glosa.nr_seq_item = item.nr_seq_item
               AND glosa.ie_fluxo = 'A'
               AND glosa.ie_tipo_item = item.ie_tipo_item
             WHERE decisao.nr_seq_segurado = p_nr_seq_segurado
               AND EXISTS (
                   SELECT 1
                     FROM pls_guia_plano guia
                    WHERE guia.nr_sequencia = decisao.nr_seq_guia
                      AND guia.nr_seq_segurado = p_nr_seq_segurado
                      AND guia.ie_status = '1'
                      AND NOT EXISTS (
                          SELECT 1
                            FROM pls_conta conta
                           WHERE conta.nr_seq_analise = p_nr_seq_analise
                             AND conta.nr_seq_guia IS NOT NULL
                             AND (
                                 conta.nr_seq_guia = guia.nr_sequencia
                                 OR guia.nr_seq_guia_principal = conta.nr_seq_guia
                             )
                      )
               )
             ORDER BY glosa.nr_seq_guia, glosa.nr_seq_item, glosa.nr_seq_motivo_tiss;
    END;

    PROCEDURE OBTER_DECISAO_COBRANCA(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_conta IN NUMBER,
        p_nr_seq_conta_proc IN NUMBER,
        p_nr_seq_conta_mat IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN c1 FOR
            WITH guias_fechadas AS (
                SELECT decisao.nr_seq_analise,
                       decisao.nr_seq_guia,
                       decisao.nr_seq_segurado,
                       (SELECT MAX(usuario.ds_usuario)
                          FROM usuario
                         WHERE UPPER(TRIM(usuario.nm_usuario)) =
                               UPPER(TRIM(decisao.nm_usuario_finalizacao))) ds_usuario_finalizacao,
                       decisao.dt_finalizacao,
                       ROW_NUMBER() OVER (
                           PARTITION BY decisao.nr_seq_guia
                           ORDER BY decisao.dt_finalizacao DESC NULLS LAST,
                                    decisao.nr_seq_analise DESC
                       ) ordem
                  FROM interface_aud_guia_decisao decisao
                 WHERE decisao.ie_fluxo = 'A'
                   AND decisao.ie_finalizada = 'S'
            ), itens_conta AS (
                SELECT conta.nr_seq_analise,
                       conta.nr_sequencia nr_seq_conta,
                       conta.nr_seq_segurado,
                       guia_proc.nr_seq_guia,
                       proc.nr_sequencia nr_seq_conta_item,
                       proc.nr_seq_guia_proc nr_seq_guia_item,
                       'P' ie_tipo_item
                  FROM pls_conta conta
                  JOIN pls_conta_proc proc ON proc.nr_seq_conta = conta.nr_sequencia
                  JOIN pls_guia_plano_proc guia_proc
                    ON guia_proc.nr_sequencia = proc.nr_seq_guia_proc
                 WHERE conta.nr_seq_analise = p_nr_seq_analise
                   AND conta.nr_sequencia = p_nr_seq_conta
                   AND proc.nr_seq_guia_proc IS NOT NULL
                UNION ALL
                SELECT conta.nr_seq_analise,
                       conta.nr_sequencia nr_seq_conta,
                       conta.nr_seq_segurado,
                       guia_mat.nr_seq_guia,
                       mat.nr_sequencia nr_seq_conta_item,
                       mat.nr_seq_guia_mat nr_seq_guia_item,
                       'M' ie_tipo_item
                  FROM pls_conta conta
                  JOIN pls_conta_mat mat ON mat.nr_seq_conta = conta.nr_sequencia
                  JOIN pls_guia_plano_mat guia_mat
                    ON guia_mat.nr_sequencia = mat.nr_seq_guia_mat
                 WHERE conta.nr_seq_analise = p_nr_seq_analise
                   AND conta.nr_sequencia = p_nr_seq_conta
                   AND mat.nr_seq_guia_mat IS NOT NULL
            )
            SELECT conta_item.nr_seq_conta_item,
                   conta_item.ie_tipo_item,
                   conta_item.nr_seq_guia,
                   conta_item.nr_seq_guia_item,
                   decisao.nr_seq_analise nr_seq_analise_origem,
                   decisao.ds_usuario_finalizacao ds_usuario_finalizacao,
                   decisao.dt_finalizacao,
                   NVL(item_c.qt_solicitada, item_a.qt_solicitada) qt_solicitada,
                   NVL(item_c.qt_autorizada, item_a.qt_autorizada) qt_autorizada,
                   NVL(item_c.qt_negada, item_a.qt_negada) qt_negada,
                   NVL(item_c.ds_justificativa, item_a.ds_justificativa) ds_justificativa,
                   CASE WHEN item_c.nr_seq_item IS NOT NULL THEN p_nr_seq_analise
                        ELSE decisao.nr_seq_analise END nr_seq_analise_decisao,
                   CASE WHEN item_c.nr_seq_item IS NOT NULL THEN 'C' ELSE 'A' END ie_fluxo_decisao,
                   glosa.nr_seq_motivo_tiss,
                   glosa.cd_motivo_tiss,
                   glosa.ds_motivo_tiss
              FROM itens_conta conta_item
              JOIN guias_fechadas decisao
                ON decisao.nr_seq_guia = conta_item.nr_seq_guia
               AND decisao.nr_seq_segurado = conta_item.nr_seq_segurado
               AND decisao.ordem = 1
              LEFT JOIN interface_aud_guia_decisao decisao_cobranca
                ON decisao_cobranca.nr_seq_analise = p_nr_seq_analise
               AND decisao_cobranca.nr_seq_guia = decisao.nr_seq_guia
               AND decisao_cobranca.nr_seq_analise_origem = decisao.nr_seq_analise
               AND decisao_cobranca.ie_fluxo = 'C'
              JOIN interface_aud_guia_item item_a
                ON item_a.nr_seq_analise = decisao.nr_seq_analise
               AND item_a.nr_seq_guia = decisao.nr_seq_guia
               AND item_a.nr_seq_item = conta_item.nr_seq_guia_item
               AND item_a.ie_fluxo = 'A'
               AND item_a.ie_tipo_item = conta_item.ie_tipo_item
              LEFT JOIN interface_aud_guia_item item_c
                ON item_c.nr_seq_analise = p_nr_seq_analise
               AND item_c.nr_seq_guia = decisao.nr_seq_guia
               AND item_c.nr_seq_item = conta_item.nr_seq_guia_item
               AND item_c.ie_fluxo = 'C'
               AND item_c.ie_tipo_item = conta_item.ie_tipo_item
               AND decisao_cobranca.nr_seq_analise IS NOT NULL
              LEFT JOIN interface_aud_guia_glosa glosa
                ON glosa.nr_seq_analise = CASE WHEN item_c.nr_seq_item IS NOT NULL
                                                THEN p_nr_seq_analise
                                                ELSE decisao.nr_seq_analise END
               AND glosa.nr_seq_guia = decisao.nr_seq_guia
               AND glosa.nr_seq_item = conta_item.nr_seq_guia_item
               AND glosa.ie_fluxo = CASE WHEN item_c.nr_seq_item IS NOT NULL THEN 'C' ELSE 'A' END
               AND glosa.ie_tipo_item = conta_item.ie_tipo_item
               AND ((item_c.nr_seq_item IS NOT NULL AND decisao_cobranca.nr_seq_analise IS NOT NULL)
                    OR (item_c.nr_seq_item IS NULL AND item_a.nr_seq_item IS NOT NULL))
             WHERE (p_nr_seq_conta_proc IS NULL AND p_nr_seq_conta_mat IS NULL)
                OR (conta_item.ie_tipo_item = 'P'
                    AND p_nr_seq_conta_proc IS NOT NULL
                    AND conta_item.nr_seq_conta_item = p_nr_seq_conta_proc)
                OR (conta_item.ie_tipo_item = 'M'
                    AND p_nr_seq_conta_mat IS NOT NULL
                    AND conta_item.nr_seq_conta_item = p_nr_seq_conta_mat)
             ORDER BY conta_item.ie_tipo_item, conta_item.nr_seq_conta_item,
                      glosa.nr_seq_motivo_tiss;
    END OBTER_DECISAO_COBRANCA;

    PROCEDURE SALVAR_DECISAO_ITEM(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_qt_autorizada IN NUMBER,
        p_ds_justificativa IN VARCHAR2,
        p_glosas_json IN CLOB,
        p_nm_usuario IN VARCHAR2
    ) IS
        quantidade_solicitada NUMBER;
        tipo_item VARCHAR2(1) := CASE UPPER(TRIM(p_ie_tipo_item)) WHEN 'PROCEDIMENTO' THEN 'P' WHEN 'MATERIAL' THEN 'M' END;
        motivos_enviados NUMBER := 0;
        motivos_validos NUMBER := 0;
    BEGIN
        IF tipo_item IS NULL OR p_nr_seq_analise IS NULL OR p_nr_seq_guia IS NULL
           OR p_nr_seq_item IS NULL OR TRIM(p_nm_usuario) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20961, 'Dados da decisão inválidos.');
        END IF;
        IF TRIM(p_ds_justificativa) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20965, 'Informe a justificativa da decisão.');
        END IF;
        validar_item_decisao(
            p_nr_seq_segurado, p_nr_seq_guia, p_nr_seq_item, p_ie_tipo_item,
            quantidade_solicitada
        );
        IF NVL(quantidade_solicitada, 0) <= 0 THEN
            RAISE_APPLICATION_ERROR(-20966, 'O item não possui quantidade solicitada válida.');
        END IF;
        IF p_qt_autorizada IS NULL
           OR p_qt_autorizada < 0
           OR p_qt_autorizada > quantidade_solicitada THEN
            RAISE_APPLICATION_ERROR(-20967, 'A quantidade autorizada não pode exceder a quantidade solicitada.');
        END IF;

        IF p_glosas_json IS NOT NULL THEN
            SELECT COUNT(DISTINCT glosa.nr_seq_motivo_tiss)
              INTO motivos_enviados
              FROM JSON_TABLE(p_glosas_json, '$[*]' COLUMNS (
                       nr_seq_motivo_tiss NUMBER PATH '$' ERROR ON ERROR
                   )) glosa;
            SELECT COUNT(DISTINCT configuracao.nr_seq_motivo_glosa)
              INTO motivos_validos
              FROM JSON_TABLE(p_glosas_json, '$[*]' COLUMNS (
                       nr_seq_motivo_tiss NUMBER PATH '$' ERROR ON ERROR
                   )) glosa
              JOIN interface_motivo_glosa_tiss_elegivel_v motivo
                ON motivo.nr_sequencia = glosa.nr_seq_motivo_tiss
              JOIN interface_motivo_glosa_tiss_config configuracao
                ON configuracao.nr_seq_motivo_glosa = motivo.nr_sequencia
               AND configuracao.ie_habilitado = 'S';
            IF motivos_enviados <> motivos_validos THEN
                RAISE_APPLICATION_ERROR(-20968, 'Uma ou mais glosas TISS não estão habilitadas para uso.');
            END IF;
        END IF;

        SELECT COUNT(1)
          INTO motivos_enviados
          FROM interface_aud_guia_decisao decisao
         WHERE decisao.nr_seq_guia = p_nr_seq_guia
           AND decisao.nr_seq_analise <> p_nr_seq_analise
           AND decisao.ie_fluxo = 'A'
           AND decisao.ie_finalizada = 'S';
        IF motivos_enviados > 0 THEN
            RAISE_APPLICATION_ERROR(-20969, 'A decisão desta guia já foi finalizada em outra análise e está somente para consulta.');
        END IF;

        BEGIN
            INSERT INTO interface_aud_guia_decisao (
                nr_seq_analise, nr_seq_guia, nr_seq_segurado, ie_fluxo,
                ie_finalizada, nm_usuario, dt_atualizacao
            ) VALUES (
                p_nr_seq_analise, p_nr_seq_guia, p_nr_seq_segurado, 'A',
                'N', SUBSTR(p_nm_usuario, 1, 30), SYSDATE
            );
        EXCEPTION
            WHEN DUP_VAL_ON_INDEX THEN
                UPDATE interface_aud_guia_decisao
                   SET nr_seq_segurado = p_nr_seq_segurado,
                       nm_usuario = SUBSTR(p_nm_usuario, 1, 30),
                       dt_atualizacao = SYSDATE
                 WHERE nr_seq_analise = p_nr_seq_analise
                   AND nr_seq_guia = p_nr_seq_guia
                   AND ie_fluxo = 'A'
                   AND ie_finalizada = 'N';
                IF SQL%ROWCOUNT = 0 THEN
                    RAISE_APPLICATION_ERROR(-20969, 'A decisão desta guia já foi finalizada e está somente para consulta.');
                END IF;
        END;

        MERGE INTO interface_aud_guia_item destino
        USING (
            SELECT p_nr_seq_analise nr_seq_analise,
                   p_nr_seq_guia nr_seq_guia,
                   p_nr_seq_item nr_seq_item,
                   'A' ie_fluxo,
                   tipo_item ie_tipo_item
              FROM dual
        ) origem
           ON (destino.nr_seq_analise = origem.nr_seq_analise
           AND destino.nr_seq_guia = origem.nr_seq_guia
           AND destino.nr_seq_item = origem.nr_seq_item
           AND destino.ie_fluxo = origem.ie_fluxo
           AND destino.ie_tipo_item = origem.ie_tipo_item)
        WHEN MATCHED THEN UPDATE SET
            destino.qt_solicitada = quantidade_solicitada,
            destino.qt_autorizada = p_qt_autorizada,
            destino.qt_negada = quantidade_solicitada - p_qt_autorizada,
            destino.ds_justificativa = TRIM(p_ds_justificativa),
            destino.nm_usuario = SUBSTR(p_nm_usuario, 1, 30),
            destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
            nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item,
            qt_solicitada, qt_autorizada, qt_negada, ds_justificativa,
            nm_usuario, dt_atualizacao
        ) VALUES (
            p_nr_seq_analise, p_nr_seq_guia, p_nr_seq_item, 'A', tipo_item,
            quantidade_solicitada, p_qt_autorizada,
            quantidade_solicitada - p_qt_autorizada,
            TRIM(p_ds_justificativa), SUBSTR(p_nm_usuario, 1, 30), SYSDATE
        );

        DELETE FROM interface_aud_guia_glosa
         WHERE nr_seq_analise = p_nr_seq_analise
           AND nr_seq_guia = p_nr_seq_guia
           AND nr_seq_item = p_nr_seq_item
           AND ie_fluxo = 'A'
           AND ie_tipo_item = tipo_item;

        IF p_glosas_json IS NOT NULL THEN
            INSERT INTO interface_aud_guia_glosa (
                nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item,
                nr_seq_motivo_tiss, cd_motivo_tiss, ds_motivo_tiss,
                nm_usuario, dt_atualizacao
            )
            SELECT DISTINCT p_nr_seq_analise, p_nr_seq_guia, p_nr_seq_item, 'A', tipo_item,
                   motivo.nr_sequencia, motivo.cd_motivo_tiss, motivo.ds_motivo_tiss,
                   SUBSTR(p_nm_usuario, 1, 30), SYSDATE
              FROM JSON_TABLE(p_glosas_json, '$[*]' COLUMNS (
                       nr_seq_motivo_tiss NUMBER PATH '$' ERROR ON ERROR
                   )) glosa
              JOIN interface_motivo_glosa_tiss_elegivel_v motivo
                ON motivo.nr_sequencia = glosa.nr_seq_motivo_tiss
              JOIN interface_motivo_glosa_tiss_config configuracao
                ON configuracao.nr_seq_motivo_glosa = motivo.nr_sequencia
               AND configuracao.ie_habilitado = 'S';
        END IF;
    END SALVAR_DECISAO_ITEM;

    PROCEDURE SALVAR_DECISAO_COBRANCA(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_conta IN NUMBER,
        p_nr_seq_conta_proc IN NUMBER,
        p_nr_seq_conta_mat IN NUMBER,
        p_nr_seq_analise_origem IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item_guia IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_qt_autorizada IN NUMBER,
        p_ds_justificativa IN VARCHAR2,
        p_glosas_json IN CLOB,
        p_nm_usuario IN VARCHAR2
    ) IS
        tipo_item VARCHAR2(1) := CASE UPPER(TRIM(p_ie_tipo_item)) WHEN 'PROCEDIMENTO' THEN 'P' WHEN 'MATERIAL' THEN 'M' END;
        guia_real NUMBER;
        item_guia_real NUMBER;
        segurado_real NUMBER;
        quantidade_faturada NUMBER;
        qt_autorizada_real NUMBER;
        qt_glosas_enviadas NUMBER := 0;
        qt_glosas_validas NUMBER := 0;
    BEGIN
        IF tipo_item = 'P' AND p_nr_seq_conta_proc IS NOT NULL AND p_nr_seq_conta_mat IS NULL THEN
            SELECT conta.nr_seq_guia, conta.nr_seq_segurado,
                   proc.nr_seq_guia_proc, NVL(proc.qt_procedimento, 0)
              INTO guia_real, segurado_real, item_guia_real, quantidade_faturada
              FROM pls_conta conta
              JOIN pls_conta_proc proc ON proc.nr_seq_conta = conta.nr_sequencia
             WHERE conta.nr_sequencia = p_nr_seq_conta
               AND conta.nr_seq_analise = p_nr_seq_analise
               AND proc.nr_sequencia = p_nr_seq_conta_proc;
        ELSIF tipo_item = 'M' AND p_nr_seq_conta_mat IS NOT NULL AND p_nr_seq_conta_proc IS NULL THEN
            SELECT conta.nr_seq_guia, conta.nr_seq_segurado,
                   mat.nr_seq_guia_mat, NVL(mat.qt_material, 0)
              INTO guia_real, segurado_real, item_guia_real, quantidade_faturada
              FROM pls_conta conta
              JOIN pls_conta_mat mat ON mat.nr_seq_conta = conta.nr_sequencia
             WHERE conta.nr_sequencia = p_nr_seq_conta
               AND conta.nr_seq_analise = p_nr_seq_analise
               AND mat.nr_sequencia = p_nr_seq_conta_mat;
        ELSE
            RAISE_APPLICATION_ERROR(-20980, 'O item da cobrança não é válido para copiar a decisão antecipada.');
        END IF;

        IF guia_real <> p_nr_seq_guia OR item_guia_real <> p_nr_seq_item_guia THEN
            RAISE_APPLICATION_ERROR(-20980, 'O item da cobrança não corresponde à guia da autorização antecipada.');
        END IF;
        IF p_qt_autorizada IS NULL OR p_qt_autorizada < 0 OR p_qt_autorizada > quantidade_faturada THEN
            RAISE_APPLICATION_ERROR(-20981, 'A quantidade autorizada deve estar entre zero e a quantidade faturada.');
        END IF;
        IF TRIM(p_ds_justificativa) IS NULL OR TRIM(p_nm_usuario) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20982, 'Informe a justificativa da decisão.');
        END IF;
        SELECT COUNT(1)
          INTO qt_autorizada_real
          FROM interface_aud_guia_decisao origem
          JOIN interface_aud_guia_item item_origem
            ON item_origem.nr_seq_analise = origem.nr_seq_analise
           AND item_origem.nr_seq_guia = origem.nr_seq_guia
           AND item_origem.ie_fluxo = 'A'
           AND item_origem.nr_seq_item = item_guia_real
           AND item_origem.ie_tipo_item = tipo_item
         WHERE origem.nr_seq_analise = p_nr_seq_analise_origem
           AND origem.nr_seq_guia = guia_real
           AND origem.nr_seq_segurado = segurado_real
           AND origem.ie_fluxo = 'A'
           AND origem.ie_finalizada = 'S';
        IF qt_autorizada_real = 0 THEN
            RAISE_APPLICATION_ERROR(-20983, 'A auditoria antecipada de origem não está finalizada.');
        END IF;

        IF p_glosas_json IS NOT NULL THEN
            SELECT COUNT(DISTINCT glosa.nr_seq_motivo_tiss)
              INTO qt_glosas_enviadas
              FROM JSON_TABLE(p_glosas_json, '$[*]' COLUMNS (
                       nr_seq_motivo_tiss NUMBER PATH '$' ERROR ON ERROR
                   )) glosa;
            SELECT COUNT(DISTINCT configuracao.nr_seq_motivo_glosa)
              INTO qt_glosas_validas
              FROM JSON_TABLE(p_glosas_json, '$[*]' COLUMNS (
                       nr_seq_motivo_tiss NUMBER PATH '$' ERROR ON ERROR
                   )) glosa
              JOIN interface_motivo_glosa_tiss_elegivel_v motivo
                ON motivo.nr_sequencia = glosa.nr_seq_motivo_tiss
              JOIN interface_motivo_glosa_tiss_config configuracao
                ON configuracao.nr_seq_motivo_glosa = motivo.nr_sequencia
               AND configuracao.ie_habilitado = 'S';
            IF qt_glosas_enviadas <> qt_glosas_validas THEN
                RAISE_APPLICATION_ERROR(-20984, 'Uma ou mais glosas TISS não estão habilitadas para uso.');
            END IF;
        END IF;

        BEGIN
            INSERT INTO interface_aud_guia_decisao (
                nr_seq_analise, nr_seq_guia, nr_seq_segurado, ie_fluxo,
                nr_seq_analise_origem, ie_finalizada, nm_usuario, dt_atualizacao
            ) VALUES (
                p_nr_seq_analise, guia_real, segurado_real, 'C',
                p_nr_seq_analise_origem, 'N', SUBSTR(p_nm_usuario, 1, 30), SYSDATE
            );
        EXCEPTION
            WHEN DUP_VAL_ON_INDEX THEN
                UPDATE interface_aud_guia_decisao
                   SET nr_seq_analise_origem = p_nr_seq_analise_origem,
                       nm_usuario = SUBSTR(p_nm_usuario, 1, 30),
                       dt_atualizacao = SYSDATE
                 WHERE nr_seq_analise = p_nr_seq_analise
                   AND nr_seq_guia = guia_real
                   AND ie_fluxo = 'C'
                   AND nr_seq_analise_origem = p_nr_seq_analise_origem;
                IF SQL%ROWCOUNT = 0 THEN
                    RAISE_APPLICATION_ERROR(-20985, 'Já existe uma decisão de autorização incompatível nesta análise.');
                END IF;
        END;

        MERGE INTO interface_aud_guia_item destino
        USING (
            SELECT p_nr_seq_analise nr_seq_analise,
                   guia_real nr_seq_guia,
                   item_guia_real nr_seq_item,
                   'C' ie_fluxo,
                   tipo_item ie_tipo_item
              FROM dual
        ) origem
           ON (destino.nr_seq_analise = origem.nr_seq_analise
           AND destino.nr_seq_guia = origem.nr_seq_guia
           AND destino.nr_seq_item = origem.nr_seq_item
           AND destino.ie_fluxo = origem.ie_fluxo
           AND destino.ie_tipo_item = origem.ie_tipo_item)
        WHEN MATCHED THEN UPDATE SET
            destino.qt_solicitada = quantidade_faturada,
            destino.qt_autorizada = p_qt_autorizada,
            destino.qt_negada = quantidade_faturada - p_qt_autorizada,
            destino.ds_justificativa = TRIM(p_ds_justificativa),
            destino.nm_usuario = SUBSTR(p_nm_usuario, 1, 30),
            destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
            nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item,
            qt_solicitada, qt_autorizada, qt_negada, ds_justificativa,
            nm_usuario, dt_atualizacao
        ) VALUES (
            p_nr_seq_analise, guia_real, item_guia_real, 'C', tipo_item,
            quantidade_faturada, p_qt_autorizada, quantidade_faturada - p_qt_autorizada,
            TRIM(p_ds_justificativa), SUBSTR(p_nm_usuario, 1, 30), SYSDATE
        );

        DELETE FROM interface_aud_guia_glosa
         WHERE nr_seq_analise = p_nr_seq_analise
           AND nr_seq_guia = guia_real
           AND nr_seq_item = item_guia_real
           AND ie_fluxo = 'C'
           AND ie_tipo_item = tipo_item;
        IF p_glosas_json IS NOT NULL THEN
            INSERT INTO interface_aud_guia_glosa (
                nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item,
                nr_seq_motivo_tiss, cd_motivo_tiss, ds_motivo_tiss,
                nm_usuario, dt_atualizacao
            )
            SELECT DISTINCT p_nr_seq_analise, guia_real, item_guia_real, 'C', tipo_item,
                   motivo.nr_sequencia, motivo.cd_motivo_tiss, motivo.ds_motivo_tiss,
                   SUBSTR(p_nm_usuario, 1, 30), SYSDATE
              FROM JSON_TABLE(p_glosas_json, '$[*]' COLUMNS (
                       nr_seq_motivo_tiss NUMBER PATH '$' ERROR ON ERROR
                   )) glosa
              JOIN interface_motivo_glosa_tiss_elegivel_v motivo
                ON motivo.nr_sequencia = glosa.nr_seq_motivo_tiss
              JOIN interface_motivo_glosa_tiss_config configuracao
                ON configuracao.nr_seq_motivo_glosa = motivo.nr_sequencia
               AND configuracao.ie_habilitado = 'S';
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20980, 'O item da cobrança não pertence à análise atual.');
    END SALVAR_DECISAO_COBRANCA;

    PROCEDURE DESFAZER_DECISAO_ITEM(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_segurado IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_nr_seq_item IN NUMBER,
        p_ie_tipo_item IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    ) IS
        quantidade_solicitada NUMBER;
        tipo_item VARCHAR2(1) := CASE UPPER(TRIM(p_ie_tipo_item)) WHEN 'PROCEDIMENTO' THEN 'P' WHEN 'MATERIAL' THEN 'M' END;
    BEGIN
        validar_item_decisao(
            p_nr_seq_segurado, p_nr_seq_guia, p_nr_seq_item, p_ie_tipo_item,
            quantidade_solicitada
        );
        IF tipo_item IS NULL THEN
            RAISE_APPLICATION_ERROR(-20961, 'Tipo de item inválido.');
        END IF;
        UPDATE interface_aud_guia_decisao
           SET nm_usuario = SUBSTR(p_nm_usuario, 1, 30),
               dt_atualizacao = SYSDATE
         WHERE nr_seq_analise = p_nr_seq_analise
           AND nr_seq_guia = p_nr_seq_guia
           AND ie_fluxo = 'A'
           AND ie_finalizada = 'N';
        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20969, 'A decisão desta guia já foi finalizada e está somente para consulta.');
        END IF;
        DELETE FROM interface_aud_guia_item
         WHERE nr_seq_analise = p_nr_seq_analise
           AND nr_seq_guia = p_nr_seq_guia
           AND nr_seq_item = p_nr_seq_item
           AND ie_fluxo = 'A'
           AND ie_tipo_item = tipo_item;
        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20963, 'O item não possui uma decisão para desfazer nesta análise.');
        END IF;
    END DESFAZER_DECISAO_ITEM;

    PROCEDURE FINALIZAR_ANALISE(p_nr_seq_analise IN NUMBER, p_nm_usuario IN VARCHAR2) IS
    BEGIN
        interface_aud_autor_estado_pck.FINALIZAR_ANALISE(p_nr_seq_analise, p_nm_usuario);
    END FINALIZAR_ANALISE;

    PROCEDURE REABRIR_ANALISE(p_nr_seq_analise IN NUMBER) IS
    BEGIN
        interface_aud_autor_estado_pck.REABRIR_ANALISE(p_nr_seq_analise);
    END REABRIR_ANALISE;
END interface_auditoria_autorizacoes_pck;
/
