/* Ponto de entrada compatível com o backend para a busca nativa do Tasy. */
CREATE OR REPLACE PROCEDURE interface_obter_tb_busca_listagem (
    p_ds_param_busca      IN VARCHAR2,
    p_nm_usuario          IN VARCHAR2,
    p_cd_estabelecimento  IN NUMBER,
    p_nr_id_transacao     IN OUT NUMBER,
    c1                    OUT SYS_REFCURSOR
) IS
BEGIN
    interface_auditoria_busca_listagem_pck.obter(
        p_ds_param_busca      => p_ds_param_busca,
        p_nm_usuario          => p_nm_usuario,
        p_cd_estabelecimento  => p_cd_estabelecimento,
        p_nr_id_transacao     => p_nr_id_transacao,
        c1                    => c1
    );
END interface_obter_tb_busca_listagem;
/
