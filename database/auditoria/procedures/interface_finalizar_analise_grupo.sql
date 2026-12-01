/* Responsável por finalizar a etapa atual da análise de um grupo. */
CREATE OR REPLACE PROCEDURE interface_finalizar_analise_grupo (
    nr_seq_analise_p          IN NUMBER,
    nr_seq_grupo_atual_p      IN NUMBER,
    nm_usuario_p              IN VARCHAR2,
    cd_estabelecimento_p      IN NUMBER,
    ds_mensagem_retorno_p     OUT VARCHAR2,
    ie_consistir_pendencias_override_p IN VARCHAR2 DEFAULT 'S'
) IS
    ie_glosa_atend_p          VARCHAR2(1) := 'N';
    ie_lib_automatic_p        VARCHAR2(1) := 'N';
    ie_alerta_confirmado_p    VARCHAR2(1) := 'N';
    ie_origem_finalizacao_p   VARCHAR2(1) := 'E';
    ie_commit_p               VARCHAR2(1) := 'S';
    ie_consistir_pendencias_p VARCHAR2(1) := NVL(UPPER(TRIM(ie_consistir_pendencias_override_p)), 'S');
    ie_grupo_enfermagem_w     VARCHAR2(1) := 'N';
    nr_id_transacao_w         NUMBER := 0;
BEGIN
    IF ie_consistir_pendencias_p NOT IN ('S', 'N') THEN
        RAISE_APPLICATION_ERROR(-20409, 'Indicador de consistências inválido.');
    END IF;

    SELECT CASE WHEN COUNT(*) > 0 THEN 'S' ELSE 'N' END
      INTO ie_grupo_enfermagem_w
      FROM interface_grupo_auditor_config
     WHERE cd_estabelecimento = cd_estabelecimento_p
       AND nr_seq_grupo_auditor = nr_seq_grupo_atual_p
       AND ie_papel = 'E'
       AND ie_situacao = 'A';

    IF ie_grupo_enfermagem_w = 'S' THEN
        /* Atualiza os itens da etapa para decidir os que não receberam ação explícita. */
        pls_atualiza_tela_analise_cta(
            nr_seq_analise_p,
            4,
            nr_seq_grupo_atual_p,
            'N',
            'N',
            'S',
            nm_usuario_p,
            'N',
            'N',
            nr_id_transacao_w,
            'S',
            'N'
        );

        interface_auditoria_glosas_pck.aplicar_decisao_padrao_itens_pendentes(
            nr_seq_analise_p,
            nr_id_transacao_w,
            nr_seq_grupo_atual_p,
            cd_estabelecimento_p,
            nm_usuario_p
        );

    END IF;

    tasy.pls_finalizar_analise_grupo(
        ie_glosa_atend_p          => ie_glosa_atend_p,
        ie_lib_automatic_p        => ie_lib_automatic_p,
        nr_seq_analise_p          => nr_seq_analise_p,
        nr_seq_grupo_atual_p      => nr_seq_grupo_atual_p,
        ie_alerta_confirmado_p    => ie_alerta_confirmado_p,
        nm_usuario_p              => nm_usuario_p,
        ds_mensagem_retorno_p     => ds_mensagem_retorno_p,
        ie_origem_finalizacao_p   => ie_origem_finalizacao_p,
        cd_estabelecimento_p      => cd_estabelecimento_p,
        ie_commit_p               => ie_commit_p,
        ie_consistir_pendencias_p => ie_consistir_pendencias_p
    );

    /* Só registra a decisão como concluída depois que o Tasy finalizar o grupo. */
    IF ie_grupo_enfermagem_w = 'S' THEN
        interface_auditoria_autorizacoes_pck.finalizar_analise(
            nr_seq_analise_p,
            nm_usuario_p
        );
    END IF;
END;
/
