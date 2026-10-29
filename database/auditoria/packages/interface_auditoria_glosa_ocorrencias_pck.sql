/* Aplicação de glosa/liberação de ocorrências vinculadas a itens da análise. */
CREATE OR REPLACE PACKAGE interface_auditoria_glosa_ocorrencias_pck AS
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

    PROCEDURE alterar_situacao_ocorrencia (
        nr_sequencia_p IN NUMBER,
        ie_ativa_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER
    );

    PROCEDURE obter_motivos_glosa (
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_conta_p IN VARCHAR2,
        ie_tipo_motivo_p IN VARCHAR2,
        motivos_p OUT SYS_REFCURSOR
    );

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
END interface_auditoria_glosa_ocorrencias_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_glosa_ocorrencias_pck AS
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
               AND interface_auditoria_motivos_pck.motivo_elegivel(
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
        interface_auditoria_motivos_pck.validar_motivo(
            nr_seq_mot_liberacao_p,
            cd_estabelecimento_p,
            'N'
        );
        interface_auditoria_motivos_pck.obter_configuracao_motivo(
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
        interface_auditoria_motivos_pck.validar_motivo(
            nr_seq_mot_liberacao_p,
            cd_estabelecimento_p,
            'S'
        );
        interface_auditoria_motivos_pck.obter_configuracao_motivo(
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
END interface_auditoria_glosa_ocorrencias_pck;
/
