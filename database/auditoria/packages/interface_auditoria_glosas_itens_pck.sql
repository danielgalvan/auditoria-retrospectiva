/* Decisão e glosas TISS no nível do item faturado. */
CREATE OR REPLACE PACKAGE interface_auditoria_glosas_itens_pck AS
    PROCEDURE adicionar_glosa_tiss_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_motivo_tiss_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );

    PROCEDURE glosar_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        qt_glosar_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );

    PROCEDURE liberar_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        qt_liberar_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );

    PROCEDURE reverter_glosa_participante (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN OUT NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_observacao_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );

    PROCEDURE aplicar_decisao_padrao_itens_pendentes (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );

    /* Aplica o motivo padrão da Segunda Consulta aos itens pendentes de uma guia. */
    PROCEDURE aplicar_decisao_segunda_consulta_guia (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_guia_p IN NUMBER,
        ie_operacao_p IN VARCHAR2,
        nr_seq_grupo_atual_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2,
        ds_complemento_p IN VARCHAR2,
        qt_itens_processados_p OUT NUMBER
    );

    /* Define fases do lote conforme dependência entre procedimento e participante. */
    PROCEDURE obter_ordem_lote (
        ie_operacao_p IN VARCHAR2,
        ds_itens_p IN CLOB,
        c1 OUT SYS_REFCURSOR
    );

    /* Informa bloqueios de dependência causados por falhas da fase anterior. */
    PROCEDURE obter_bloqueios_lote (
        ie_operacao_p IN VARCHAR2,
        ds_itens_p IN CLOB,
        ds_participantes_falhos_p IN CLOB,
        ds_procedimentos_falhos_p IN CLOB,
        c1 OUT SYS_REFCURSOR
    );
END interface_auditoria_glosas_itens_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_glosas_itens_pck AS
    PROCEDURE obter_quantidade_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        qt_apresentada_p OUT NUMBER
    ) IS
        qt_contexto_w NUMBER;
    BEGIN
        IF nr_seq_conta_p IS NULL
           OR (nr_seq_conta_proc_p IS NULL AND nr_seq_conta_mat_p IS NULL)
           OR (nr_seq_conta_proc_p IS NOT NULL AND nr_seq_conta_mat_p IS NOT NULL)
           OR (nr_seq_proc_partic_p IS NOT NULL AND nr_seq_conta_proc_p IS NULL) THEN
            RAISE_APPLICATION_ERROR(-20020, 'O contexto do item é inválido.');
        END IF;

        IF nr_seq_conta_mat_p IS NOT NULL THEN
            SELECT qt_material_imp
              INTO qt_apresentada_p
              FROM pls_conta_mat
             WHERE nr_sequencia = nr_seq_conta_mat_p
               AND nr_seq_conta = nr_seq_conta_p;
        ELSIF nr_seq_proc_partic_p IS NOT NULL THEN
            SELECT proc.qt_procedimento_imp
              INTO qt_apresentada_p
              FROM pls_conta_proc proc
              JOIN pls_proc_participante participante
                ON participante.nr_seq_conta_proc = proc.nr_sequencia
             WHERE proc.nr_sequencia = nr_seq_conta_proc_p
               AND participante.nr_sequencia = nr_seq_proc_partic_p
               AND proc.nr_seq_conta = nr_seq_conta_p;
        ELSE
            SELECT qt_procedimento_imp
              INTO qt_apresentada_p
              FROM pls_conta_proc
             WHERE nr_sequencia = nr_seq_conta_proc_p
               AND nr_seq_conta = nr_seq_conta_p;
        END IF;

        SELECT COUNT(1)
          INTO qt_contexto_w
          FROM w_pls_analise_item item
         WHERE item.nr_seq_analise = nr_seq_analise_p
           AND item.nr_id_transacao = nr_id_transacao_p
           AND item.nr_seq_conta = nr_seq_conta_p
           AND NVL(item.nr_seq_conta_proc, -1) = NVL(nr_seq_conta_proc_p, -1)
           AND NVL(item.nr_seq_conta_mat, -1) = NVL(nr_seq_conta_mat_p, -1)
           AND (
               NVL(item.nr_seq_proc_partic, -1) = NVL(nr_seq_proc_partic_p, -1)
               OR (
                   nr_seq_proc_partic_p IS NOT NULL
                   AND item.nr_seq_proc_partic IS NULL
                   AND EXISTS (
                       SELECT 1
                         FROM pls_proc_participante participante
                        WHERE participante.nr_sequencia = nr_seq_proc_partic_p
                          AND participante.nr_seq_conta_proc = nr_seq_conta_proc_p
                   )
               )
           );

        IF qt_contexto_w = 0 THEN
            RAISE_APPLICATION_ERROR(-20021, 'O item não pertence à análise carregada. Atualize a conta e tente novamente.');
        END IF;

        IF nr_seq_proc_partic_p IS NOT NULL THEN
            SELECT COUNT(1)
              INTO qt_contexto_w
              FROM w_pls_analise_item item
             WHERE item.nr_seq_analise = nr_seq_analise_p
               AND item.nr_id_transacao = nr_id_transacao_p
               AND item.nr_seq_conta = nr_seq_conta_p
               AND item.nr_seq_conta_proc = nr_seq_conta_proc_p
               AND item.nr_seq_proc_partic IS NULL
               AND NVL(item.ie_status_item, 'X') IN ('S', 'L')
               AND NVL(item.qt_apresentada, 0) > 0
               AND NVL(item.qt_liberado, 0) = 0;

            IF qt_contexto_w > 0 THEN
                RAISE_APPLICATION_ERROR(
                    -20029,
                    'O procedimento está glosado integralmente; não é possível decidir seus participantes.'
                );
            END IF;
        END IF;

        IF NVL(qt_apresentada_p, 0) <= 0 THEN
            RAISE_APPLICATION_ERROR(-20022, 'O item não possui quantidade apresentada para decisão.');
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20021, 'O item não foi encontrado na conta informada.');
    END obter_quantidade_item;

    PROCEDURE reverter_glosa_participante (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN OUT NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_observacao_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_apresentada_w NUMBER;
        qt_item_w NUMBER;
    BEGIN
        IF nr_seq_proc_partic_p IS NULL OR nr_seq_w_item_p IS NULL THEN
            RAISE_APPLICATION_ERROR(-20020, 'O contexto do participante é inválido.');
        END IF;

        SELECT COUNT(1)
          INTO qt_item_w
          FROM w_pls_analise_item item
         WHERE item.nr_sequencia = nr_seq_w_item_p
           AND item.nr_seq_analise = nr_seq_analise_p
           AND item.nr_id_transacao = nr_id_transacao_p
           AND item.nr_seq_conta = nr_seq_conta_p
           AND item.nr_seq_conta_proc = nr_seq_conta_proc_p
           AND item.nr_seq_proc_partic IS NULL;

        IF qt_item_w = 0 THEN
            RAISE_APPLICATION_ERROR(-20021, 'O item não pertence à análise carregada. Atualize a conta e tente novamente.');
        END IF;

        obter_quantidade_item(
            nr_seq_analise_p,
            nr_id_transacao_p,
            nr_seq_conta_p,
            nr_seq_conta_proc_p,
            NULL,
            nr_seq_proc_partic_p,
            qt_apresentada_w
        );

        interface_auditoria_glosa_ocorrencias_pck.liberar_ocorrencia(
            nr_seq_analise_p,
            nr_seq_conta_p,
            nr_seq_grupo_atual_p,
            nr_seq_w_item_p,
            nr_seq_mot_liberacao_p,
            ds_observacao_p,
            nr_id_transacao_p,
            nr_seq_conta_proc_p,
            NULL,
            nr_seq_proc_partic_p,
            cd_estabelecimento_p,
            nm_usuario_p
        );
    END reverter_glosa_participante;

    PROCEDURE carregar_glosas_item (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
    BEGIN
        pls_gerar_w_analise_glosa_ocor(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            ie_glosando_item_p => 'S',
            nm_usuario_p => nm_usuario_p
        );
    END carregar_glosas_item;

    PROCEDURE gravar_glosa_tiss_item (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_motivo_tiss_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_glosada_ativa_w NUMBER;
        qt_motivo_disponivel_w NUMBER;
        nr_seq_glosa_conta_w pls_conta_glosa.nr_sequencia%TYPE;
    BEGIN
        IF nr_seq_motivo_tiss_p IS NULL THEN
            RAISE_APPLICATION_ERROR(-20027, 'Selecione um motivo TISS para adicionar à lista.');
        END IF;

        SELECT COUNT(1)
          INTO qt_motivo_disponivel_w
          FROM interface_motivo_glosa_tiss_elegivel_v motivo
          JOIN interface_motivo_glosa_tiss_config configuracao
            ON configuracao.nr_seq_motivo_glosa = motivo.nr_sequencia
           AND configuracao.ie_habilitado = 'S'
         WHERE motivo.nr_sequencia = nr_seq_motivo_tiss_p;

        IF qt_motivo_disponivel_w = 0 THEN
            RAISE_APPLICATION_ERROR(-20027, 'O motivo TISS não está habilitado para uso.');
        END IF;

        SELECT COUNT(1)
          INTO qt_glosada_ativa_w
          FROM pls_conta_glosa glosa
         WHERE glosa.nr_seq_motivo_glosa = nr_seq_motivo_tiss_p
           AND NVL(glosa.ie_situacao, 'A') = 'A'
           AND (
               (nr_seq_conta_mat_p IS NOT NULL AND glosa.nr_seq_conta_mat = nr_seq_conta_mat_p)
               OR (nr_seq_proc_partic_p IS NOT NULL AND glosa.nr_seq_proc_partic = nr_seq_proc_partic_p)
               OR (nr_seq_proc_partic_p IS NULL AND nr_seq_conta_mat_p IS NULL
                   AND glosa.nr_seq_conta_proc = nr_seq_conta_proc_p
                   AND glosa.nr_seq_proc_partic IS NULL)
           );

        IF qt_glosada_ativa_w > 0 THEN
            RAISE_APPLICATION_ERROR(-20025, 'Este motivo TISS já está ativo para o item.');
        END IF;

        /* Retira seleções temporárias deixadas por versões anteriores do fluxo. */
        FOR glosa_w IN (
            SELECT glosa.nr_sequencia
              FROM w_pls_analise_glosa_ocor glosa
             WHERE glosa.nr_seq_analise = nr_seq_analise_p
               AND glosa.nm_usuario = nm_usuario_p
               AND glosa.nr_seq_motivo_glosa = nr_seq_motivo_tiss_p
               AND glosa.ie_situacao = 'A'
               AND glosa.ie_inserido_auditor = 'S'
               AND NVL(glosa.nr_seq_conta, -1) = NVL(nr_seq_conta_p, -1)
               AND NVL(glosa.nr_seq_conta_proc, -1) = NVL(nr_seq_conta_proc_p, -1)
               AND NVL(glosa.nr_seq_conta_mat, -1) = NVL(nr_seq_conta_mat_p, -1)
               AND NVL(glosa.nr_seq_proc_partic, -1) = NVL(nr_seq_proc_partic_p, -1)
        ) LOOP
            pls_analise_altera_sit_w_ocor(
                nr_sequencia_p => glosa_w.nr_sequencia,
                ie_acao_p => 'D',
                ie_origem_acao_p => 'N',
                nm_usuario_p => nm_usuario_p,
                nr_seq_analise_p => nr_seq_analise_p
            );
        END LOOP;

        /* Usa a rotina nativa para gravar a glosa TISS no registro persistente do item. */
        pls_analise_inserir_glosa_item(
            nr_seq_analise_p,
            nr_seq_conta_p,
            nr_seq_conta_proc_p,
            nr_seq_conta_mat_p,
            nr_seq_proc_partic_p,
            NULL,
            nr_seq_motivo_tiss_p,
            'N',
            cd_estabelecimento_p,
            nm_usuario_p,
            'N',
            nr_seq_glosa_conta_w
        );

        SELECT COUNT(1)
          INTO qt_glosada_ativa_w
          FROM pls_conta_glosa glosa
         WHERE glosa.nr_seq_motivo_glosa = nr_seq_motivo_tiss_p
           AND glosa.nr_seq_conta = nr_seq_conta_p
           AND NVL(glosa.ie_situacao, 'A') = 'A'
           AND (
               (nr_seq_conta_mat_p IS NOT NULL AND glosa.nr_seq_conta_mat = nr_seq_conta_mat_p)
               OR (nr_seq_proc_partic_p IS NOT NULL AND glosa.nr_seq_proc_partic = nr_seq_proc_partic_p)
               OR (nr_seq_proc_partic_p IS NULL AND nr_seq_conta_mat_p IS NULL
                   AND glosa.nr_seq_conta_proc = nr_seq_conta_proc_p
                   AND glosa.nr_seq_proc_partic IS NULL)
           );

        IF qt_glosada_ativa_w = 0 THEN
            RAISE_APPLICATION_ERROR(-20028, 'A glosa TISS não foi gravada para o item.');
        END IF;
    END gravar_glosa_tiss_item;

    PROCEDURE adicionar_glosa_tiss_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_motivo_tiss_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_apresentada_w NUMBER;
    BEGIN
        obter_quantidade_item(
            nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            qt_apresentada_w
        );

        gravar_glosa_tiss_item(
            nr_seq_analise_p, nr_seq_conta_p, nr_seq_conta_proc_p,
            nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            nr_seq_motivo_tiss_p, cd_estabelecimento_p, nm_usuario_p
        );
    END adicionar_glosa_tiss_item;

    PROCEDURE executar_glosa_item (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        qt_liberar_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        ie_obriga_parecer_p IN VARCHAR2,
        ie_obriga_ocor_parcial_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    ) IS
    BEGIN
        pls_analise_glosar_item(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            qt_liberar_p => qt_liberar_p,
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            ds_parecer_p => ds_parecer_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            ie_obriga_parecer_p => ie_obriga_parecer_p,
            ie_obriga_ocorrencia_p => 'N',
            ie_finalizacao_p => 'N',
            ie_pre_analise_p => 'N',
            nm_usuario_p => nm_usuario_p,
            ie_glosa_pos_estab_p => 'N',
            ie_obriga_ocor_parcial_p => ie_obriga_ocor_parcial_p
        );
    END executar_glosa_item;

    PROCEDURE glosar_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        qt_glosar_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_apresentada_w NUMBER;
        ie_obriga_parecer_w VARCHAR2(1);
    BEGIN
        obter_quantidade_item(
            nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            qt_apresentada_w
        );

        IF nr_seq_proc_partic_p IS NOT NULL AND NVL(qt_glosar_p, 0) <> 1 THEN
            RAISE_APPLICATION_ERROR(-20030, 'A glosa do participante é integral.');
        ELSIF nr_seq_proc_partic_p IS NULL
              AND (qt_glosar_p IS NULL OR qt_glosar_p <= 0 OR qt_glosar_p > qt_apresentada_w) THEN
            RAISE_APPLICATION_ERROR(-20023, 'Informe uma quantidade maior que zero e menor ou igual à quantidade apresentada.');
        END IF;

        interface_auditoria_motivos_pck.validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'N');
        interface_auditoria_motivos_pck.obter_configuracao_motivo(
            nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'N',
            ds_parecer_p, ie_obriga_parecer_w, 'N'
        );
        ie_obriga_parecer_w := 'N';

        carregar_glosas_item(
            nr_seq_analise_p, nr_seq_conta_p, nr_seq_grupo_atual_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            nm_usuario_p
        );

        executar_glosa_item(
            nr_seq_analise_p,
            nr_seq_conta_p,
            nr_seq_conta_proc_p,
            nr_seq_conta_mat_p,
            nr_seq_proc_partic_p,
            CASE
                WHEN nr_seq_proc_partic_p IS NOT NULL THEN NULL
                ELSE qt_apresentada_w - qt_glosar_p
            END,
            nr_seq_mot_liberacao_p,
            ds_parecer_p,
            cd_estabelecimento_p,
            nr_seq_grupo_atual_p,
            ie_obriga_parecer_w,
            'N',
            nm_usuario_p
        );
    END glosar_item;

    PROCEDURE liberar_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        qt_liberar_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_apresentada_w NUMBER;
        ie_obriga_parecer_w VARCHAR2(1);
    BEGIN
        obter_quantidade_item(
            nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            qt_apresentada_w
        );

        IF qt_liberar_p IS NULL OR qt_liberar_p < 0 OR qt_liberar_p > qt_apresentada_w THEN
            RAISE_APPLICATION_ERROR(-20023, 'Informe uma quantidade entre zero e a quantidade apresentada.');
        END IF;

        interface_auditoria_motivos_pck.validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'S');
        interface_auditoria_motivos_pck.obter_configuracao_motivo(
            nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'S',
            ds_parecer_p, ie_obriga_parecer_w, 'N'
        );
        ie_obriga_parecer_w := 'N';

        carregar_glosas_item(
            nr_seq_analise_p, nr_seq_conta_p, nr_seq_grupo_atual_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            nm_usuario_p
        );

        executar_glosa_item(
            nr_seq_analise_p,
            nr_seq_conta_p,
            nr_seq_conta_proc_p,
            nr_seq_conta_mat_p,
            nr_seq_proc_partic_p,
            qt_liberar_p,
            nr_seq_mot_liberacao_p,
            ds_parecer_p,
            cd_estabelecimento_p,
            nr_seq_grupo_atual_p,
            ie_obriga_parecer_w,
            'N',
            nm_usuario_p
        );
    END liberar_item;

    PROCEDURE obter_motivo_padrao_glosa (
        cd_estabelecimento_p IN NUMBER,
        nr_seq_mot_liberacao_p OUT NUMBER,
        ds_parecer_p OUT VARCHAR2,
        ie_obriga_parecer_p OUT VARCHAR2
    ) IS
    BEGIN
        BEGIN
            SELECT TO_NUMBER(vl_configuracao)
              INTO nr_seq_mot_liberacao_p
              FROM interface_configuracao
             WHERE cd_configuracao = 'MOTIVO_PADRAO_GLOSA_ITEM';
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(-20026, 'Configure um motivo padrão de glosa válido antes de finalizar a etapa.');
            WHEN VALUE_ERROR OR INVALID_NUMBER THEN
                RAISE_APPLICATION_ERROR(-20026, 'Configure um motivo padrão de glosa válido antes de finalizar a etapa.');
        END;

        interface_auditoria_motivos_pck.validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'N');

        SELECT NVL(ds_parecer, '')
          INTO ds_parecer_p
          FROM pls_mot_lib_analise_conta
         WHERE nr_sequencia = nr_seq_mot_liberacao_p
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = 'N';

        interface_auditoria_motivos_pck.obter_configuracao_motivo(
            nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'N',
            ds_parecer_p, ie_obriga_parecer_p
        );
    END obter_motivo_padrao_glosa;

    PROCEDURE obter_motivo_padrao_liberacao (
        cd_estabelecimento_p IN NUMBER,
        nr_seq_mot_liberacao_p OUT NUMBER,
        ds_parecer_p OUT VARCHAR2,
        ie_obriga_parecer_p OUT VARCHAR2
    ) IS
    BEGIN
        BEGIN
            SELECT TO_NUMBER(vl_configuracao)
              INTO nr_seq_mot_liberacao_p
              FROM interface_configuracao
             WHERE cd_configuracao = 'MOTIVO_PADRAO_LIBERACAO_ITEM';
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(-20026, 'Configure um motivo padrão de liberação válido antes de finalizar a etapa.');
            WHEN VALUE_ERROR OR INVALID_NUMBER THEN
                RAISE_APPLICATION_ERROR(-20026, 'Configure um motivo padrão de liberação válido antes de finalizar a etapa.');
        END;

        interface_auditoria_motivos_pck.validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'S');

        SELECT NVL(ds_parecer, '')
          INTO ds_parecer_p
          FROM pls_mot_lib_analise_conta
         WHERE nr_sequencia = nr_seq_mot_liberacao_p
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = 'S';

        interface_auditoria_motivos_pck.obter_configuracao_motivo(
            nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'S',
            ds_parecer_p, ie_obriga_parecer_p
        );
    END obter_motivo_padrao_liberacao;

    PROCEDURE glosar_item_total (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        ie_obriga_parecer_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_apresentada_w NUMBER;
    BEGIN
        obter_quantidade_item(
            nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            qt_apresentada_w
        );

        carregar_glosas_item(
            nr_seq_analise_p, nr_seq_conta_p, nr_seq_grupo_atual_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            nm_usuario_p
        );

        executar_glosa_item(
            nr_seq_analise_p,
            nr_seq_conta_p,
            nr_seq_conta_proc_p,
            nr_seq_conta_mat_p,
            nr_seq_proc_partic_p,
            0,
            nr_seq_mot_liberacao_p,
            ds_parecer_p,
            cd_estabelecimento_p,
            nr_seq_grupo_atual_p,
            ie_obriga_parecer_p,
            'N',
            nm_usuario_p
        );
    END glosar_item_total;

    PROCEDURE liberar_item_total (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        ie_obriga_parecer_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_apresentada_w NUMBER;
    BEGIN
        obter_quantidade_item(
            nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            qt_apresentada_w
        );

        carregar_glosas_item(
            nr_seq_analise_p, nr_seq_conta_p, nr_seq_grupo_atual_p,
            nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
            nm_usuario_p
        );

        executar_glosa_item(
            nr_seq_analise_p,
            nr_seq_conta_p,
            nr_seq_conta_proc_p,
            nr_seq_conta_mat_p,
            nr_seq_proc_partic_p,
            qt_apresentada_w,
            nr_seq_mot_liberacao_p,
            ds_parecer_p,
            cd_estabelecimento_p,
            nr_seq_grupo_atual_p,
            ie_obriga_parecer_p,
            'N',
            nm_usuario_p
        );
    END liberar_item_total;

    PROCEDURE aplicar_decisao_padrao_itens_pendentes (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        TYPE item_rec IS RECORD (
            nr_seq_conta pls_conta.nr_sequencia%TYPE,
            nr_seq_conta_proc pls_conta_proc.nr_sequencia%TYPE,
            nr_seq_conta_mat pls_conta_mat.nr_sequencia%TYPE,
            nr_seq_proc_partic pls_proc_participante.nr_sequencia%TYPE
        );
        TYPE item_tab IS TABLE OF item_rec INDEX BY PLS_INTEGER;
        itens_w item_tab;
        indice_w PLS_INTEGER := 0;
        ie_quantidade_informada_w VARCHAR2(20);
        nr_seq_motivo_padrao_w NUMBER;
        ds_parecer_w VARCHAR2(4000);
        ie_obriga_parecer_w VARCHAR2(1);
        qt_apresentada_w NUMBER;
    BEGIN
        SELECT NVL(MAX(UPPER(TRIM(vl_configuracao))), 'LIBERADA')
          INTO ie_quantidade_informada_w
          FROM interface_configuracao
         WHERE cd_configuracao = 'QUANTIDADE_GLOSA_INFORMADA';

        FOR item IN (
            SELECT DISTINCT
                   analise.nr_seq_conta,
                   analise.nr_seq_conta_proc,
                   analise.nr_seq_conta_mat,
                   analise.nr_seq_proc_partic
              FROM w_pls_analise_item analise
             WHERE analise.nr_seq_analise = nr_seq_analise_p
               AND analise.nr_id_transacao = nr_id_transacao_p
               AND analise.nm_usuario = nm_usuario_p
               AND analise.ie_tipo_linha = 'IC'
               AND analise.ie_status_analise = 'A'
               AND analise.ie_pend_grupo = 'S'
               AND analise.nr_seq_conta IS NOT NULL
               AND NVL(analise.qt_apresentada, 0) > 0
               AND (analise.nr_seq_conta_proc IS NOT NULL
                    OR analise.nr_seq_conta_mat IS NOT NULL)
               AND NVL(analise.ie_status_item, 'X') NOT IN ('S', 'L')
             ORDER BY analise.nr_seq_conta,
                      analise.nr_seq_conta_proc,
                      analise.nr_seq_conta_mat,
                      analise.nr_seq_proc_partic
        ) LOOP
            indice_w := indice_w + 1;
            itens_w(indice_w).nr_seq_conta := item.nr_seq_conta;
            itens_w(indice_w).nr_seq_conta_proc := item.nr_seq_conta_proc;
            itens_w(indice_w).nr_seq_conta_mat := item.nr_seq_conta_mat;
            itens_w(indice_w).nr_seq_proc_partic := item.nr_seq_proc_partic;
        END LOOP;

        IF itens_w.COUNT = 0 THEN
            RETURN;
        END IF;

        IF ie_quantidade_informada_w = 'LIBERADA' THEN
            obter_motivo_padrao_glosa(
                cd_estabelecimento_p, nr_seq_motivo_padrao_w,
                ds_parecer_w, ie_obriga_parecer_w
            );
        ELSIF ie_quantidade_informada_w = 'GLOSADA' THEN
            obter_motivo_padrao_liberacao(
                cd_estabelecimento_p, nr_seq_motivo_padrao_w,
                ds_parecer_w, ie_obriga_parecer_w
            );
        ELSE
            RAISE_APPLICATION_ERROR(-20026, 'Configure a quantidade informada na decisão como glosada ou liberada.');
        END IF;

        /* Valida todos os itens pendentes antes de começar a aplicar a decisão padrão. */
        FOR indice_w IN 1 .. itens_w.COUNT LOOP
            obter_quantidade_item(
                nr_seq_analise_p, nr_id_transacao_p,
                itens_w(indice_w).nr_seq_conta,
                itens_w(indice_w).nr_seq_conta_proc,
                itens_w(indice_w).nr_seq_conta_mat,
                itens_w(indice_w).nr_seq_proc_partic,
                qt_apresentada_w
            );
        END LOOP;

        FOR indice_w IN 1 .. itens_w.COUNT LOOP
            IF ie_quantidade_informada_w = 'LIBERADA' THEN
                glosar_item_total(
                    nr_seq_analise_p,
                    nr_id_transacao_p,
                    itens_w(indice_w).nr_seq_conta,
                    itens_w(indice_w).nr_seq_conta_proc,
                    itens_w(indice_w).nr_seq_conta_mat,
                    itens_w(indice_w).nr_seq_proc_partic,
                    nr_seq_motivo_padrao_w,
                    ds_parecer_w,
                    cd_estabelecimento_p,
                    nr_seq_grupo_atual_p,
                    ie_obriga_parecer_w,
                    nm_usuario_p
                );
            ELSE
                liberar_item_total(
                    nr_seq_analise_p,
                    nr_id_transacao_p,
                    itens_w(indice_w).nr_seq_conta,
                    itens_w(indice_w).nr_seq_conta_proc,
                    itens_w(indice_w).nr_seq_conta_mat,
                    itens_w(indice_w).nr_seq_proc_partic,
                    nr_seq_motivo_padrao_w,
                    ds_parecer_w,
                    cd_estabelecimento_p,
                    nr_seq_grupo_atual_p,
                    ie_obriga_parecer_w,
                    nm_usuario_p
                );
            END IF;
        END LOOP;
    END aplicar_decisao_padrao_itens_pendentes;

    PROCEDURE aplicar_decisao_segunda_consulta_guia (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_guia_p IN NUMBER,
        ie_operacao_p IN VARCHAR2,
        nr_seq_grupo_atual_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2,
        ds_complemento_p IN VARCHAR2,
        qt_itens_processados_p OUT NUMBER
    ) IS
        TYPE item_rec IS RECORD (
            nr_seq_conta pls_conta.nr_sequencia%TYPE,
            nr_seq_conta_proc pls_conta_proc.nr_sequencia%TYPE,
            nr_seq_conta_mat pls_conta_mat.nr_sequencia%TYPE,
            nr_seq_proc_partic pls_proc_participante.nr_sequencia%TYPE
        );
        TYPE item_tab IS TABLE OF item_rec INDEX BY PLS_INTEGER;
        itens_w item_tab;
        indice_w PLS_INTEGER := 0;
        nr_seq_motivo_w NUMBER;
        ie_tipo_motivo_w VARCHAR2(1);
        ds_parecer_w VARCHAR2(4000);
        ie_obriga_parecer_w VARCHAR2(1);
        ie_operacao_w VARCHAR2(1);
        qt_apresentada_w NUMBER;
        qt_guias_w NUMBER;
    BEGIN
        qt_itens_processados_p := 0;

        IF UPPER(TRIM(ie_operacao_p)) IN ('G', 'GLOSAR') THEN
            ie_operacao_w := 'G';
        ELSIF UPPER(TRIM(ie_operacao_p)) IN ('L', 'LIBERAR') THEN
            ie_operacao_w := 'L';
        ELSE
            RAISE_APPLICATION_ERROR(-20029, 'Decisão da Segunda Consulta inválida.');
        END IF;

        SELECT COUNT(1)
          INTO qt_guias_w
          FROM pls_conta
         WHERE nr_seq_analise = nr_seq_analise_p
           AND nr_seq_guia = nr_seq_guia_p;

        IF qt_guias_w = 0 THEN
            RAISE_APPLICATION_ERROR(-20029, 'A guia não pertence à análise informada.');
        END IF;

        nr_seq_motivo_w := interface_aud_seg_cons_mot_pck.obter_motivo(
            ie_operacao_w, cd_estabelecimento_p
        );
        ie_tipo_motivo_w := CASE ie_operacao_w WHEN 'G' THEN 'N' ELSE 'S' END;

        SELECT NVL(ds_parecer, '')
          INTO ds_parecer_w
          FROM pls_mot_lib_analise_conta
         WHERE nr_sequencia = nr_seq_motivo_w
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = ie_tipo_motivo_w;

        interface_auditoria_motivos_pck.obter_configuracao_motivo(
            nr_seq_motivo_w,
            cd_estabelecimento_p,
            ie_tipo_motivo_w,
            ds_parecer_w,
            ie_obriga_parecer_w,
            'N'
        );
        IF TRIM(ds_complemento_p) IS NOT NULL THEN
            ds_parecer_w := SUBSTR(
                CASE WHEN TRIM(ds_parecer_w) IS NULL THEN ''
                     ELSE ds_parecer_w || CHR(10) END || TRIM(ds_complemento_p),
                1,
                4000
            );
        END IF;
        ie_obriga_parecer_w := 'N';

        FOR item IN (
            SELECT DISTINCT
                   analise.nr_seq_conta,
                   analise.nr_seq_conta_proc,
                   analise.nr_seq_conta_mat,
                   analise.nr_seq_proc_partic
              FROM w_pls_analise_item analise
              JOIN pls_conta conta
                ON conta.nr_sequencia = analise.nr_seq_conta
             WHERE analise.nr_seq_analise = nr_seq_analise_p
               AND analise.nr_id_transacao = nr_id_transacao_p
               AND analise.nm_usuario = nm_usuario_p
               AND analise.ie_tipo_linha = 'IC'
               AND analise.ie_status_analise = 'A'
               AND analise.ie_pend_grupo = 'S'
               AND conta.nr_seq_analise = nr_seq_analise_p
               AND conta.nr_seq_guia = nr_seq_guia_p
               AND NVL(analise.qt_apresentada, 0) > 0
               AND (analise.nr_seq_conta_proc IS NOT NULL
                    OR analise.nr_seq_conta_mat IS NOT NULL)
               AND NVL(analise.ie_status_item, 'X') NOT IN ('S', 'L')
             ORDER BY analise.nr_seq_conta,
                      analise.nr_seq_conta_proc,
                      analise.nr_seq_conta_mat,
                      analise.nr_seq_proc_partic
        ) LOOP
            indice_w := indice_w + 1;
            itens_w(indice_w).nr_seq_conta := item.nr_seq_conta;
            itens_w(indice_w).nr_seq_conta_proc := item.nr_seq_conta_proc;
            itens_w(indice_w).nr_seq_conta_mat := item.nr_seq_conta_mat;
            itens_w(indice_w).nr_seq_proc_partic := item.nr_seq_proc_partic;
        END LOOP;

        /* Valida todos os itens antes de iniciar alterações na conta. */
        FOR indice_w IN 1 .. itens_w.COUNT LOOP
            obter_quantidade_item(
                nr_seq_analise_p,
                nr_id_transacao_p,
                itens_w(indice_w).nr_seq_conta,
                itens_w(indice_w).nr_seq_conta_proc,
                itens_w(indice_w).nr_seq_conta_mat,
                itens_w(indice_w).nr_seq_proc_partic,
                qt_apresentada_w
            );
        END LOOP;

        FOR indice_w IN 1 .. itens_w.COUNT LOOP
            IF ie_operacao_w = 'G' THEN
                glosar_item_total(
                    nr_seq_analise_p,
                    nr_id_transacao_p,
                    itens_w(indice_w).nr_seq_conta,
                    itens_w(indice_w).nr_seq_conta_proc,
                    itens_w(indice_w).nr_seq_conta_mat,
                    itens_w(indice_w).nr_seq_proc_partic,
                    nr_seq_motivo_w,
                    ds_parecer_w,
                    cd_estabelecimento_p,
                    nr_seq_grupo_atual_p,
                    ie_obriga_parecer_w,
                    nm_usuario_p
                );
            ELSE
                liberar_item_total(
                    nr_seq_analise_p,
                    nr_id_transacao_p,
                    itens_w(indice_w).nr_seq_conta,
                    itens_w(indice_w).nr_seq_conta_proc,
                    itens_w(indice_w).nr_seq_conta_mat,
                    itens_w(indice_w).nr_seq_proc_partic,
                    nr_seq_motivo_w,
                    ds_parecer_w,
                    cd_estabelecimento_p,
                    nr_seq_grupo_atual_p,
                    ie_obriga_parecer_w,
                    nm_usuario_p
                );
            END IF;
            qt_itens_processados_p := qt_itens_processados_p + 1;
        END LOOP;
    END aplicar_decisao_segunda_consulta_guia;

    PROCEDURE obter_ordem_lote (
        ie_operacao_p IN VARCHAR2,
        ds_itens_p IN CLOB,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN c1 FOR
            SELECT item.client_id,
                   CASE
                       WHEN UPPER(TRIM(ie_operacao_p)) IN ('GLOSS', 'UNDO_RELEASE')
                            AND item.nr_seq_proc_partic IS NOT NULL THEN 1
                       WHEN UPPER(TRIM(ie_operacao_p)) NOT IN ('GLOSS', 'UNDO_RELEASE')
                            AND item.nr_seq_proc_partic IS NULL THEN 1
                       ELSE 2
                   END nr_fase
              FROM JSON_TABLE(
                       ds_itens_p,
                       '$[*]' COLUMNS (
                           nr_ordem FOR ORDINALITY,
                           client_id VARCHAR2(120) PATH '$.client_id',
                           nr_seq_proc_partic NUMBER PATH '$.procedure_participant_id'
                       )
                   ) item
             ORDER BY nr_fase, item.nr_ordem;
    END obter_ordem_lote;

    PROCEDURE obter_bloqueios_lote (
        ie_operacao_p IN VARCHAR2,
        ds_itens_p IN CLOB,
        ds_participantes_falhos_p IN CLOB,
        ds_procedimentos_falhos_p IN CLOB,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN c1 FOR
            WITH itens AS (
                SELECT item.client_id,
                       item.nr_seq_conta_proc,
                       item.nr_seq_proc_partic
                  FROM JSON_TABLE(
                           ds_itens_p,
                           '$[*]' COLUMNS (
                               nr_ordem FOR ORDINALITY,
                               client_id VARCHAR2(120) PATH '$.client_id',
                               nr_seq_conta_proc NUMBER PATH '$.procedure_account_id',
                               nr_seq_proc_partic NUMBER PATH '$.procedure_participant_id'
                           )
                       ) item
            ),
            participantes_falhos AS (
                SELECT falha.nr_seq_conta_proc
                  FROM JSON_TABLE(
                           NVL(ds_participantes_falhos_p, '[]'),
                           '$[*]' COLUMNS (
                               nr_seq_conta_proc NUMBER PATH '$'
                           )
                       ) falha
            ),
            procedimentos_falhos AS (
                SELECT falha.nr_seq_conta_proc
                  FROM JSON_TABLE(
                           NVL(ds_procedimentos_falhos_p, '[]'),
                           '$[*]' COLUMNS (
                               nr_seq_conta_proc NUMBER PATH '$'
                           )
                       ) falha
            )
            SELECT item.client_id,
                   CASE
                       WHEN UPPER(TRIM(ie_operacao_p)) IN ('GLOSS', 'UNDO_RELEASE')
                        AND item.nr_seq_proc_partic IS NULL
                        AND EXISTS (
                            SELECT 1
                              FROM participantes_falhos falha
                             WHERE falha.nr_seq_conta_proc = item.nr_seq_conta_proc
                        )
                       THEN 'O procedimento não foi decidido porque a decisão de um participante falhou.'
                       WHEN UPPER(TRIM(ie_operacao_p)) NOT IN ('GLOSS', 'UNDO_RELEASE')
                        AND item.nr_seq_proc_partic IS NOT NULL
                        AND EXISTS (
                            SELECT 1
                              FROM procedimentos_falhos falha
                             WHERE falha.nr_seq_conta_proc = item.nr_seq_conta_proc
                        )
                       THEN 'O participante não foi decidido porque a decisão do procedimento falhou.'
                   END ds_motivo
              FROM itens item
             WHERE (UPPER(TRIM(ie_operacao_p)) IN ('GLOSS', 'UNDO_RELEASE')
                    AND item.nr_seq_proc_partic IS NULL
                    AND EXISTS (
                        SELECT 1
                          FROM participantes_falhos falha
                         WHERE falha.nr_seq_conta_proc = item.nr_seq_conta_proc
                    ))
                OR (UPPER(TRIM(ie_operacao_p)) NOT IN ('GLOSS', 'UNDO_RELEASE')
                    AND item.nr_seq_proc_partic IS NOT NULL
                    AND EXISTS (
                        SELECT 1
                          FROM procedimentos_falhos falha
                         WHERE falha.nr_seq_conta_proc = item.nr_seq_conta_proc
                    ));
    END obter_bloqueios_lote;
END interface_auditoria_glosas_itens_pck;
/
