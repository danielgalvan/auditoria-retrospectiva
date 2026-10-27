/* Fachada para materializar glosas e ocorrências no contexto selecionado da auditoria. */
/* Mantém conta, grupo e relações pai/filho do item antes de delegar ao Tasy. */
CREATE OR REPLACE PACKAGE interface_auditoria_glosas_pck AS
    /* Regra comum para elegibilidade do motivo no catálogo e na aplicação. */
    FUNCTION motivo_elegivel (
        ie_situacao_p IN pls_mot_lib_analise_conta.ie_situacao%TYPE,
        ie_analise_conta_med_p IN pls_mot_lib_analise_conta.ie_analise_conta_med%TYPE,
        ie_tipo_conta_p IN pls_mot_lib_analise_conta.ie_tipo_conta%TYPE,
        ie_pre_analise_p IN pls_mot_lib_analise_conta.ie_pre_analise%TYPE,
        ie_reconsistencia_p IN pls_mot_lib_analise_conta.ie_reconsistencia%TYPE,
        ie_substitui_item_p IN pls_mot_lib_analise_conta.ie_substitui_item%TYPE,
        ie_documento_fisico_p IN pls_mot_lib_analise_conta.ie_documento_fisico%TYPE,
        ie_glosa_manual_p IN pls_mot_lib_analise_conta.ie_glosa_manual%TYPE,
        ie_liberacao_especial_p IN pls_mot_lib_analise_conta.ie_liberacao_especial%TYPE,
        ie_tipo_conta_alvo_p IN VARCHAR2,
        ie_escopo_p IN VARCHAR2
    ) RETURN VARCHAR2;

    /*
       Carrega as ocorrências aplicáveis à conta ou ao item informado.
       Procedimento, material e participante identificam o item e seu contexto pai.
       IE_GLOSANDO_ITEM preserva as ocorrências inseridas pelo auditor durante a glosa.
    */
    PROCEDURE ativar_ocorrencias (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        ie_glosando_item_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    );
    /*
       Ativa ou inativa uma ocorrência já materializada na análise.
       Delega a permissão e os reflexos de glosa à rotina nativa do Tasy.
    */
    PROCEDURE alterar_situacao_ocorrencia (
        nr_sequencia_p IN NUMBER,
        ie_ativa_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER
    );
    /*
       Lista motivos de glosa ou liberação aplicáveis à conta auditada.
       Retorna também o parecer padrão para preenchimento imediato da tela,
       evitando uma consulta adicional a cada motivo selecionado.
    */
    PROCEDURE obter_motivos_glosa (
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_conta_p IN VARCHAR2,
        ie_tipo_motivo_p IN VARCHAR2,
        motivos_p OUT SYS_REFCURSOR
    );
    /*
       Aplica a glosa da ocorrência selecionada no item informado.
       Atualiza a situação, grava o motivo e parecer e recompõe os itens
       temporários para refletir imediatamente o resultado na auditoria.
    */
    PROCEDURE glosar_ocorrencia (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );
    /*
       Libera o item glosado usando o motivo e o parecer selecionados.
       Recompõe a seleção, atualiza a tela da análise e recarrega as
       ocorrências temporárias da conta para o contexto do item.
    */
    PROCEDURE liberar_ocorrencia (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_observacao_p IN VARCHAR2,
        nr_id_transacao_p IN OUT NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );
    /* Grava imediatamente um motivo TISS na glosa persistente do item. */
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
    /* Grava a quantidade glosada; a quantidade liberada é calculada pelo Tasy. */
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
    /* Grava a quantidade liberada; a quantidade glosada é calculada pelo Tasy. */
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
    /* Desfaz a glosa de um participante pela rotina nativa de liberação do Tasy. */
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
    /* Aplica o motivo oposto configurado aos itens pendentes da etapa de Enfermagem. */
    PROCEDURE aplicar_decisao_padrao_itens_pendentes (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    );
END interface_auditoria_glosas_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_glosas_pck AS
    FUNCTION motivo_elegivel (
        ie_situacao_p IN pls_mot_lib_analise_conta.ie_situacao%TYPE,
        ie_analise_conta_med_p IN pls_mot_lib_analise_conta.ie_analise_conta_med%TYPE,
        ie_tipo_conta_p IN pls_mot_lib_analise_conta.ie_tipo_conta%TYPE,
        ie_pre_analise_p IN pls_mot_lib_analise_conta.ie_pre_analise%TYPE,
        ie_reconsistencia_p IN pls_mot_lib_analise_conta.ie_reconsistencia%TYPE,
        ie_substitui_item_p IN pls_mot_lib_analise_conta.ie_substitui_item%TYPE,
        ie_documento_fisico_p IN pls_mot_lib_analise_conta.ie_documento_fisico%TYPE,
        ie_glosa_manual_p IN pls_mot_lib_analise_conta.ie_glosa_manual%TYPE,
        ie_liberacao_especial_p IN pls_mot_lib_analise_conta.ie_liberacao_especial%TYPE,
        ie_tipo_conta_alvo_p IN VARCHAR2,
        ie_escopo_p IN VARCHAR2
    ) RETURN VARCHAR2 IS
    BEGIN
        IF NVL(ie_situacao_p, '?') <> 'A'
           OR NVL(ie_analise_conta_med_p, 'S') <> 'S' THEN
            RETURN 'N';
        END IF;

        IF ie_escopo_p = 'C' THEN
            IF NOT (ie_tipo_conta_p IS NULL OR ie_tipo_conta_p IN ('A', 'L')) THEN
                RETURN 'N';
            END IF;
        ELSIF ie_escopo_p = 'A' THEN
            IF ie_tipo_conta_p IS NOT NULL
               AND ie_tipo_conta_p <> 'A'
               AND (ie_tipo_conta_alvo_p IS NULL
                    OR ie_tipo_conta_p <> ie_tipo_conta_alvo_p) THEN
                RETURN 'N';
            END IF;
        ELSE
            RETURN 'N';
        END IF;

        IF NOT (ie_pre_analise_p = 'S'
                OR ie_reconsistencia_p = 'S'
                OR ie_substitui_item_p = 'S'
                OR ie_documento_fisico_p = 'S'
                OR ie_glosa_manual_p = 'S'
                OR ie_liberacao_especial_p = 'S') THEN
            RETURN 'S';
        END IF;

        RETURN 'N';
    END motivo_elegivel;

    FUNCTION motivo_disponivel (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2
    ) RETURN BOOLEAN IS
        qt_motivos_w NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO qt_motivos_w
          FROM pls_mot_lib_analise_conta
         WHERE nr_sequencia = nr_seq_motivo_p
           AND ie_tipo_motivo = UPPER(TRIM(ie_tipo_motivo_p))
           AND cd_estabelecimento = cd_estabelecimento_p
           AND interface_auditoria_glosas_pck.motivo_elegivel(
                   ie_situacao,
                   ie_analise_conta_med,
                   ie_tipo_conta,
                   ie_pre_analise,
                   ie_reconsistencia,
                   ie_substitui_item,
                   ie_documento_fisico,
                   ie_glosa_manual,
                   ie_liberacao_especial,
                   NULL,
                   'C'
               ) = 'S';

        RETURN qt_motivos_w > 0;
    END motivo_disponivel;

    PROCEDURE validar_motivo (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2
    ) IS
    BEGIN
        IF NOT motivo_disponivel(
            nr_seq_motivo_p,
            cd_estabelecimento_p,
            ie_tipo_motivo_p
        ) THEN
            RAISE_APPLICATION_ERROR(
                -20002,
                'Motivo de glosa/liberação não está disponível para esta operação.'
            );
        END IF;
    END validar_motivo;

    PROCEDURE obter_configuracao_motivo (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2,
        ds_parecer_p IN VARCHAR2,
        ie_obriga_parecer_p OUT VARCHAR2,
        ie_validar_parecer_p IN VARCHAR2 DEFAULT 'S'
    ) IS
    BEGIN
        SELECT ie_obriga_parecer
          INTO ie_obriga_parecer_p
          FROM interface_motivo_auditoria_config
         WHERE nr_seq_motivo_tasy = nr_seq_motivo_p
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = UPPER(TRIM(ie_tipo_motivo_p))
           AND ie_ativo = 'S';

        IF ie_obriga_parecer_p = 'S'
           AND NVL(ie_validar_parecer_p, 'S') = 'S'
           AND TRIM(ds_parecer_p) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20005, 'O parecer é obrigatório para este motivo.');
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20004, 'Motivo inativo na configuração da interface.');
    END obter_configuracao_motivo;

    PROCEDURE ativar_ocorrencias (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        ie_glosando_item_p IN VARCHAR2,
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
            ie_glosando_item_p => ie_glosando_item_p,
            nm_usuario_p => nm_usuario_p
        );
    END ativar_ocorrencias;

    PROCEDURE alterar_situacao_ocorrencia (
        nr_sequencia_p IN NUMBER,
        ie_ativa_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER
    ) IS
        ie_acao_w VARCHAR2(1);
    BEGIN
        ie_acao_w := CASE UPPER(TRIM(ie_ativa_p)) WHEN 'S' THEN 'M' WHEN 'N' THEN 'D' END;
        IF ie_acao_w IS NULL THEN
            RAISE_APPLICATION_ERROR(-20001, 'Situação da ocorrência inválida.');
        END IF;

        pls_analise_altera_sit_w_ocor(
            nr_sequencia_p => nr_sequencia_p,
            ie_acao_p => ie_acao_w,
            ie_origem_acao_p => 'N',
            nm_usuario_p => nm_usuario_p,
            nr_seq_analise_p => nr_seq_analise_p
        );
    END alterar_situacao_ocorrencia;

    PROCEDURE obter_motivos_glosa (
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_conta_p IN VARCHAR2,
        ie_tipo_motivo_p IN VARCHAR2,
        motivos_p OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN motivos_p FOR
            SELECT motivo.nr_sequencia,
                   motivo.ds_motivo_liberacao,
                   motivo.ds_parecer,
                   configuracao.ie_obriga_parecer
              FROM pls_mot_lib_analise_conta motivo
              JOIN interface_motivo_auditoria_config configuracao
                ON configuracao.nr_seq_motivo_tasy = motivo.nr_sequencia
               AND configuracao.cd_estabelecimento = motivo.cd_estabelecimento
               AND configuracao.ie_tipo_motivo = motivo.ie_tipo_motivo
             WHERE motivo.ie_tipo_motivo = UPPER(TRIM(ie_tipo_motivo_p))
               AND configuracao.ie_ativo = 'S'
               AND motivo.cd_estabelecimento = cd_estabelecimento_p
               AND interface_auditoria_glosas_pck.motivo_elegivel(
                       motivo.ie_situacao,
                       motivo.ie_analise_conta_med,
                       motivo.ie_tipo_conta,
                       motivo.ie_pre_analise,
                       motivo.ie_reconsistencia,
                       motivo.ie_substitui_item,
                       motivo.ie_documento_fisico,
                       motivo.ie_glosa_manual,
                       motivo.ie_liberacao_especial,
                       ie_tipo_conta_p,
                       'A'
                   ) = 'S'
             ORDER BY motivo.ds_motivo_liberacao;
    END obter_motivos_glosa;

    PROCEDURE glosar_ocorrencia (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        ie_obriga_parecer_w VARCHAR2(1);
    BEGIN
        validar_motivo(
            nr_seq_mot_liberacao_p,
            cd_estabelecimento_p,
            'N'
        );
        obter_configuracao_motivo(
            nr_seq_mot_liberacao_p,
            cd_estabelecimento_p,
            'N',
            ds_parecer_p,
            ie_obriga_parecer_w
        );

        pls_analise_altera_sit_w_ocor(
            nr_seq_analise_p => nr_seq_analise_p,
            nm_usuario_p => nm_usuario_p,
            ie_acao_p => 'M',
            nr_sequencia_p => nr_seq_w_item_p,
            ie_origem_acao_p => NULL
        );

        pls_analise_glosar_item(
            ie_pre_analise_p => 'N',
            ie_obriga_ocor_parcial_p => 'S',
            ie_glosa_atend_p => NULL,
            ie_obriga_ocorrencia_p => 'N',
            ie_obriga_parecer_p => ie_obriga_parecer_w,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            ie_finalizacao_p => 'N',
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            nr_seq_analise_p => nr_seq_analise_p,
            nm_usuario_p => nm_usuario_p,
            ds_parecer_p => ds_parecer_p,
            qt_liberar_p => NULL,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            ie_glosa_pos_estab_p => 'N',
            nr_seq_conta_mat_p => nr_seq_conta_mat_p
        );

        pls_gerar_w_analise_selec_item(
            nr_seq_analise_p => nr_seq_analise_p,
            nm_usuario_p => nm_usuario_p,
            ie_html_p => 'S',
            qt_liberar_p => NULL,
            nr_id_transacao_p => NULL,
            nr_seq_w_item_p => nr_seq_w_item_p,
            ie_commit_p => 'S',
            ie_opcao_p => 'D'
        );
    END glosar_ocorrencia;

    PROCEDURE liberar_ocorrencia (
        nr_seq_analise_p IN NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        ds_observacao_p IN VARCHAR2,
        nr_id_transacao_p IN OUT NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        ie_obriga_parecer_w VARCHAR2(1);
    BEGIN
        validar_motivo(
            nr_seq_mot_liberacao_p,
            cd_estabelecimento_p,
            'S'
        );
        obter_configuracao_motivo(
            nr_seq_mot_liberacao_p,
            cd_estabelecimento_p,
            'S',
            ds_observacao_p,
            ie_obriga_parecer_w
        );

        pls_delete_w_analise_selecao(
            nr_seq_analise_p => nr_seq_analise_p,
            nm_usuario_p => nm_usuario_p
        );

        pls_gerar_w_analise_selec_item(
            nr_seq_analise_p => nr_seq_analise_p,
            nm_usuario_p => nm_usuario_p,
            ie_html_p => 'S',
            qt_liberar_p => NULL,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_w_item_p => nr_seq_w_item_p,
            ie_commit_p => 'S',
            ie_opcao_p => 'M'
        );

        pls_analise_liberar_glosar_pag(
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            ds_observacao_p => ds_observacao_p,
            nr_seq_analise_p => nr_seq_analise_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nm_usuario_p => nm_usuario_p,
            ie_acao_p => 'L',
            nr_id_transacao_p => nr_id_transacao_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nr_seq_w_item_p => nr_seq_w_item_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p
        );

        pls_atualiza_tela_analise_cta(
            ie_html5_p => 'S',
            nr_seq_grupo_p => nr_seq_grupo_atual_p,
            nr_seq_analise_p => nr_seq_analise_p,
            nr_nivel_p => 4,
            nm_usuario_p => nm_usuario_p,
            nr_id_transacao_p => nr_id_transacao_p,
            ie_checados_p => NULL,
            ie_pendentes_p => 'N',
            ie_cabecalho_p => 'N',
            ie_ocultar_canc_p => 'N',
            ie_somente_ocor_p => 'N',
            ie_minha_analise_p => 'N'
        );

        pls_gerar_w_analise_glosa_ocor(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            ie_glosando_item_p => NULL,
            nm_usuario_p => nm_usuario_p
        );
    END liberar_ocorrencia;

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

        liberar_ocorrencia(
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

        validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'N');
        obter_configuracao_motivo(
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

        validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'S');
        obter_configuracao_motivo(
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

        validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'N');

        SELECT NVL(ds_parecer, '')
          INTO ds_parecer_p
          FROM pls_mot_lib_analise_conta
         WHERE nr_sequencia = nr_seq_mot_liberacao_p
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = 'N';

        obter_configuracao_motivo(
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

        validar_motivo(nr_seq_mot_liberacao_p, cd_estabelecimento_p, 'S');

        SELECT NVL(ds_parecer, '')
          INTO ds_parecer_p
          FROM pls_mot_lib_analise_conta
         WHERE nr_sequencia = nr_seq_mot_liberacao_p
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = 'S';

        obter_configuracao_motivo(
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
END interface_auditoria_glosas_pck;
/
