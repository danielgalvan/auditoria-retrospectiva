/* Responsável por finalizar a etapa atual da análise de um grupo. */
CREATE OR REPLACE PROCEDURE interface_finalizar_analise_grupo (
    nr_seq_analise_p          IN NUMBER,
    nr_seq_grupo_atual_p      IN NUMBER,
    nm_usuario_p              IN VARCHAR2,
    cd_estabelecimento_p      IN NUMBER,
    nr_id_transacao_p         IN NUMBER,
    ds_mensagem_retorno_p     OUT VARCHAR2
) IS
    ie_glosa_atend_p          VARCHAR2(1) := 'N';
    ie_lib_automatic_p        VARCHAR2(1) := 'N';
    ie_alerta_confirmado_p    VARCHAR2(1) := 'N';
    ie_origem_finalizacao_p   VARCHAR2(1) := 'E';
    ie_commit_p               VARCHAR2(1) := 'S';
    ie_consistir_pendencias_p VARCHAR2(1) := 'S';
BEGIN
    interface_auditoria_item_check_pck.validar_finalizacao(
        nr_seq_analise_p,
        nr_id_transacao_p
    );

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
END;
/
