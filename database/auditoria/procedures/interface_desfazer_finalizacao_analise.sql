/* Responsável por desfazer a finalização da etapa de análise de um grupo. */
CREATE OR REPLACE PROCEDURE interface_desfazer_finalizacao_analise (
    nr_seq_aud_conta_grupo_p IN NUMBER,
    nr_seq_grupo_p           IN NUMBER,
    nm_usuario_p             IN VARCHAR2,
    nr_seq_analise_p         IN NUMBER,
    cd_estabelecimento_p     IN NUMBER
) IS
    ie_permite_em_auditoria_p VARCHAR2(1) := 'S';
BEGIN
    tasy.pls_desf_final_grupo_analise(
        ie_permite_em_auditoria_p => ie_permite_em_auditoria_p,
        nr_seq_aud_conta_grupo_p  => nr_seq_aud_conta_grupo_p,
        nr_seq_grupo_p            => nr_seq_grupo_p,
        nm_usuario_p              => nm_usuario_p,
        nr_seq_analise_p          => nr_seq_analise_p,
        cd_estabelecimento_p      => cd_estabelecimento_p
    );
END;
/
