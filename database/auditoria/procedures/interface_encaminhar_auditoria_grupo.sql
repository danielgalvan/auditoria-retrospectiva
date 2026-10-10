/* Encaminha a auditoria para outro grupo, preservando a observação informada pelo usuário. */
CREATE OR REPLACE PROCEDURE interface_encaminhar_auditoria_grupo (
    ds_observacao_p       IN VARCHAR2,
    nr_seq_grupo_p        IN NUMBER,
    nr_seq_analise_p      IN NUMBER,
    nr_seq_grupo_atual_p  IN NUMBER,
    nm_usuario_p          IN VARCHAR2,
    cd_estabelecimento_p  IN NUMBER
) IS
BEGIN
    tasy.pls_inserir_grupo_analise(
        ds_observacao_p      => ds_observacao_p,
        ie_encaminhar_p      => 'S',
        nr_seq_grupo_p       => nr_seq_grupo_p,
        nr_seq_analise_p     => nr_seq_analise_p,
        nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
        nm_usuario_p         => nm_usuario_p,
        cd_estabelecimento_p => cd_estabelecimento_p
    );
END;
/
