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
    /* Centraliza no Oracle as regras de glosa/liberação usadas pelos lotes da interface. */
    PROCEDURE executar_decisao_lote_item (
        ie_operacao_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN OUT NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        qt_cobrada_p IN NUMBER,
        qt_glosada_p IN NUMBER,
        qt_liberada_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        nr_seq_motivo_tiss_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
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
        RETURN interface_auditoria_motivos_pck.motivo_elegivel(
            ie_situacao_p => ie_situacao_p,
            ie_analise_conta_med_p => ie_analise_conta_med_p,
            ie_tipo_conta_p => ie_tipo_conta_p,
            ie_pre_analise_p => ie_pre_analise_p,
            ie_reconsistencia_p => ie_reconsistencia_p,
            ie_substitui_item_p => ie_substitui_item_p,
            ie_documento_fisico_p => ie_documento_fisico_p,
            ie_glosa_manual_p => ie_glosa_manual_p,
            ie_liberacao_especial_p => ie_liberacao_especial_p,
            ie_tipo_conta_alvo_p => ie_tipo_conta_alvo_p,
            ie_escopo_p => ie_escopo_p
        );
    END motivo_elegivel;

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
        interface_auditoria_glosa_ocorrencias_pck.ativar_ocorrencias(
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
    BEGIN
        interface_auditoria_glosa_ocorrencias_pck.alterar_situacao_ocorrencia(
            nr_sequencia_p => nr_sequencia_p,
            ie_ativa_p => ie_ativa_p,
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
        interface_auditoria_glosa_ocorrencias_pck.obter_motivos_glosa(
            cd_estabelecimento_p => cd_estabelecimento_p,
            ie_tipo_conta_p => ie_tipo_conta_p,
            ie_tipo_motivo_p => ie_tipo_motivo_p,
            motivos_p => motivos_p
        );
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
    BEGIN
        interface_auditoria_glosa_ocorrencias_pck.glosar_ocorrencia(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nr_seq_w_item_p => nr_seq_w_item_p,
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            ds_parecer_p => ds_parecer_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nm_usuario_p => nm_usuario_p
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
    BEGIN
        interface_auditoria_glosa_ocorrencias_pck.liberar_ocorrencia(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nr_seq_w_item_p => nr_seq_w_item_p,
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            ds_observacao_p => ds_observacao_p,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nm_usuario_p => nm_usuario_p
        );
    END liberar_ocorrencia;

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
    BEGIN
        interface_auditoria_glosas_itens_pck.adicionar_glosa_tiss_item(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            nr_seq_motivo_tiss_p => nr_seq_motivo_tiss_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nm_usuario_p => nm_usuario_p
        );
    END adicionar_glosa_tiss_item;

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
    BEGIN
        interface_auditoria_glosas_itens_pck.glosar_item(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            qt_glosar_p => qt_glosar_p,
            ds_parecer_p => ds_parecer_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nm_usuario_p => nm_usuario_p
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
    BEGIN
        interface_auditoria_glosas_itens_pck.liberar_item(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_conta_mat_p => nr_seq_conta_mat_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            qt_liberar_p => qt_liberar_p,
            ds_parecer_p => ds_parecer_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nm_usuario_p => nm_usuario_p
        );
    END liberar_item;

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
    BEGIN
        interface_auditoria_glosas_itens_pck.reverter_glosa_participante(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_conta_p => nr_seq_conta_p,
            nr_seq_conta_proc_p => nr_seq_conta_proc_p,
            nr_seq_proc_partic_p => nr_seq_proc_partic_p,
            nr_seq_w_item_p => nr_seq_w_item_p,
            nr_seq_mot_liberacao_p => nr_seq_mot_liberacao_p,
            ds_observacao_p => ds_observacao_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            nm_usuario_p => nm_usuario_p
        );
    END reverter_glosa_participante;

    PROCEDURE aplicar_decisao_padrao_itens_pendentes (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
    BEGIN
        interface_auditoria_glosas_itens_pck.aplicar_decisao_padrao_itens_pendentes(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nm_usuario_p => nm_usuario_p
        );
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
    BEGIN
        interface_auditoria_glosas_itens_pck.aplicar_decisao_segunda_consulta_guia(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            nr_seq_guia_p => nr_seq_guia_p,
            ie_operacao_p => ie_operacao_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            cd_estabelecimento_p => cd_estabelecimento_p,
            nm_usuario_p => nm_usuario_p,
            ds_complemento_p => ds_complemento_p,
            qt_itens_processados_p => qt_itens_processados_p
        );
    END aplicar_decisao_segunda_consulta_guia;

    PROCEDURE executar_decisao_lote_item (
        ie_operacao_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN OUT NUMBER,
        nr_seq_conta_p IN NUMBER,
        nr_seq_conta_proc_p IN NUMBER,
        nr_seq_conta_mat_p IN NUMBER,
        nr_seq_proc_partic_p IN NUMBER,
        nr_seq_w_item_p IN NUMBER,
        nr_seq_mot_liberacao_p IN NUMBER,
        qt_cobrada_p IN NUMBER,
        qt_glosada_p IN NUMBER,
        qt_liberada_p IN NUMBER,
        ds_parecer_p IN VARCHAR2,
        nr_seq_motivo_tiss_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        nr_seq_grupo_atual_p IN NUMBER,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_decisao_v NUMBER;
        item_participante_v BOOLEAN := nr_seq_proc_partic_p IS NOT NULL;
        acao_com_glosa_tiss_v BOOLEAN := ie_operacao_p IN ('gloss', 'release', 'undo_release');
    BEGIN
        IF ie_operacao_p IS NULL
           OR ie_operacao_p NOT IN ('gloss', 'undo_gloss', 'release', 'undo_release') THEN
            RAISE_APPLICATION_ERROR(-20031, 'Operação de lote inválida.');
        END IF;

        IF acao_com_glosa_tiss_v AND nr_seq_motivo_tiss_p IS NULL THEN
            RAISE_APPLICATION_ERROR(-20011, 'Selecione um motivo TISS para os itens.');
        END IF;

        IF acao_com_glosa_tiss_v THEN
            BEGIN
                adicionar_glosa_tiss_item(
                    nr_seq_analise_p,
                    nr_id_transacao_p,
                    nr_seq_conta_p,
                    nr_seq_conta_proc_p,
                    nr_seq_conta_mat_p,
                    nr_seq_proc_partic_p,
                    nr_seq_motivo_tiss_p,
                    cd_estabelecimento_p,
                    nm_usuario_p
                );
            EXCEPTION
                WHEN OTHERS THEN
                    IF SQLCODE <> -20025 THEN
                        RAISE;
                    END IF;
            END;

            ativar_ocorrencias(
                nr_seq_analise_p,
                nr_seq_conta_p,
                nr_seq_grupo_atual_p,
                nr_seq_conta_proc_p,
                nr_seq_conta_mat_p,
                nr_seq_proc_partic_p,
                'S',
                nm_usuario_p
            );
        END IF;

        IF ie_operacao_p = 'gloss' THEN
            qt_decisao_v := CASE WHEN item_participante_v THEN 1 ELSE NVL(qt_glosada_p, 0) END;
            IF qt_decisao_v <= 0 THEN
                RAISE_APPLICATION_ERROR(-20033, 'O item não possui quantidade pendente para glosar.');
            END IF;
            glosar_item(
                nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
                nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
                nr_seq_mot_liberacao_p, qt_decisao_v, ds_parecer_p,
                cd_estabelecimento_p, nr_seq_grupo_atual_p, nm_usuario_p
            );
        ELSIF ie_operacao_p = 'undo_release' THEN
            qt_decisao_v := CASE WHEN item_participante_v THEN 1 ELSE NVL(qt_cobrada_p, 0) END;
            IF qt_decisao_v <= 0 THEN
                RAISE_APPLICATION_ERROR(-20022, 'O item não possui quantidade apresentada.');
            END IF;
            glosar_item(
                nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
                nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
                nr_seq_mot_liberacao_p, qt_decisao_v, ds_parecer_p,
                cd_estabelecimento_p, nr_seq_grupo_atual_p, nm_usuario_p
            );
        ELSIF ie_operacao_p = 'release' THEN
            qt_decisao_v := NVL(qt_liberada_p, 0);
            IF qt_decisao_v <= 0 THEN
                RAISE_APPLICATION_ERROR(-20034, 'O item não possui quantidade pendente para liberar.');
            END IF;
            liberar_item(
                nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
                nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
                nr_seq_mot_liberacao_p, qt_decisao_v, ds_parecer_p,
                cd_estabelecimento_p, nr_seq_grupo_atual_p, nm_usuario_p
            );
        ELSIF item_participante_v THEN
            IF nr_seq_conta_proc_p IS NULL OR nr_seq_w_item_p IS NULL THEN
                RAISE_APPLICATION_ERROR(-20032, 'Não foi possível identificar o participante para desfazer a glosa.');
            END IF;
            reverter_glosa_participante(
                nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
                nr_seq_conta_proc_p, nr_seq_proc_partic_p, nr_seq_w_item_p,
                nr_seq_mot_liberacao_p, ds_parecer_p, cd_estabelecimento_p,
                nr_seq_grupo_atual_p, nm_usuario_p
            );
        ELSE
            qt_decisao_v := NVL(qt_cobrada_p, 0);
            IF qt_decisao_v <= 0 THEN
                RAISE_APPLICATION_ERROR(-20022, 'O item não possui quantidade apresentada.');
            END IF;
            liberar_item(
                nr_seq_analise_p, nr_id_transacao_p, nr_seq_conta_p,
                nr_seq_conta_proc_p, nr_seq_conta_mat_p, nr_seq_proc_partic_p,
                nr_seq_mot_liberacao_p, qt_decisao_v, ds_parecer_p,
                cd_estabelecimento_p, nr_seq_grupo_atual_p, nm_usuario_p
            );
        END IF;
    END executar_decisao_lote_item;
END interface_auditoria_glosas_pck;
/
