/* Responsável por desvincular o usuário da auditoria em análise. */
CREATE OR REPLACE PROCEDURE interface_desvincular_auditoria (
    nr_seq_aud_conta_grupo_p IN NUMBER,
    nm_usuario_p             IN VARCHAR2,
    nr_seq_analise_p         IN NUMBER,
    cd_estabelecimento_p     IN NUMBER
) IS
BEGIN
    -- Ponto de extensão da interface para concluir a atuação do auditor.
    tasy.pls_finalizar_tempo_auditor(
        nr_seq_aud_conta_grupo_p => nr_seq_aud_conta_grupo_p,
        nm_usuario_p             => nm_usuario_p,
        nr_seq_analise_p         => nr_seq_analise_p,
        cd_estabelecimento_p     => cd_estabelecimento_p
    );
END;
/
