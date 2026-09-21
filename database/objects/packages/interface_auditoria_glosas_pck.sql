/* Fachada para materializar glosas e ocorrências no contexto selecionado da auditoria. */
/* Mantém conta, grupo e relações pai/filho do item antes de delegar ao Tasy. */
CREATE OR REPLACE PACKAGE interface_auditoria_glosas_pck AS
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
END interface_auditoria_glosas_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_glosas_pck AS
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
END interface_auditoria_glosas_pck;
/
