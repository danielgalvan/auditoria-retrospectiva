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
        ie_obriga_parecer_p OUT VARCHAR2
    ) IS
    BEGIN
        SELECT ie_obriga_parecer
          INTO ie_obriga_parecer_p
          FROM interface_motivo_auditoria_config
         WHERE nr_seq_motivo_tasy = nr_seq_motivo_p
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = UPPER(TRIM(ie_tipo_motivo_p))
           AND ie_ativo = 'S';

        IF ie_obriga_parecer_p = 'S' AND TRIM(ds_parecer_p) IS NULL THEN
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
END interface_auditoria_glosas_pck;
/
