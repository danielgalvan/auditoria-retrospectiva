/* Responsável por assumir uma auditoria em nome do usuário e grupo informados. */
CREATE OR REPLACE PROCEDURE interface_assumir_auditoria (
    nr_seq_analise_p     IN  NUMBER,
    nr_seq_grupo_p       IN  NUMBER,
    nm_usuario_p         IN  VARCHAR2,
    ds_retorno_p         OUT VARCHAR2,
    ie_tipo_retorno_p    OUT VARCHAR2
) IS
BEGIN
    -- Ponto de extensão da interface. Por enquanto, mantém o comportamento
    -- nativo do Tasy para iniciar a análise do grupo responsável.
    tasy.pls_iniciar_analise_grupo(
        nr_seq_analise_p,
        nr_seq_grupo_p,
        nm_usuario_p,
        ds_retorno_p,
        ie_tipo_retorno_p
    );
END;
/
