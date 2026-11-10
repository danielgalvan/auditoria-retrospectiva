/* Responsável por desfazer a finalização da etapa de análise de um grupo. */
CREATE OR REPLACE PROCEDURE interface_desfazer_finalizacao_analise (
    nr_seq_aud_conta_grupo_p IN NUMBER,
    nr_seq_grupo_p           IN NUMBER,
    nm_usuario_p             IN VARCHAR2,
    nr_seq_analise_p         IN NUMBER,
    cd_estabelecimento_p     IN NUMBER
) IS
    ie_permite_em_auditoria_p VARCHAR2(1) := 'S';
    ie_grupo_enfermagem_w     VARCHAR2(1) := 'N';
BEGIN
    SELECT CASE WHEN COUNT(*) > 0 THEN 'S' ELSE 'N' END
      INTO ie_grupo_enfermagem_w
      FROM interface_grupo_auditor_config
     WHERE cd_estabelecimento = cd_estabelecimento_p
       AND nr_seq_grupo_auditor = nr_seq_grupo_p
       AND ie_papel = 'E'
       AND ie_situacao = 'A';

    tasy.pls_desf_final_grupo_analise(
        ie_permite_em_auditoria_p => ie_permite_em_auditoria_p,
        nr_seq_aud_conta_grupo_p  => nr_seq_aud_conta_grupo_p,
        nr_seq_grupo_p            => nr_seq_grupo_p,
        nm_usuario_p              => nm_usuario_p,
        nr_seq_analise_p          => nr_seq_analise_p,
        cd_estabelecimento_p      => cd_estabelecimento_p
    );

    IF ie_grupo_enfermagem_w = 'S' THEN
        interface_auditoria_autorizacoes_pck.reabrir_analise(nr_seq_analise_p);
    END IF;
END;
/
