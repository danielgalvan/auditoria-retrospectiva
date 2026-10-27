/* Fachada compatível para as consultas de auditoria usadas pela interface. */
/* Delega a implementação aos packages especializados por domínio. */
CREATE OR REPLACE PACKAGE interface_auditoria_consultas_pck AS
    PROCEDURE obter_beneficiario (
        nr_seq_analise_p    IN NUMBER,
        nr_id_transacao_p   IN NUMBER,
        c1                  OUT SYS_REFCURSOR
    );

    PROCEDURE obter_lote_faturamento (
        nr_seq_analise_p    IN NUMBER,
        nr_id_transacao_p   IN NUMBER,
        c1                  OUT SYS_REFCURSOR
    );
    PROCEDURE obter_contexto_tecnico (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna o grupo atual e os tempos exibidos no cabeçalho e rodapé da auditoria. */
    PROCEDURE obter_tempos_analise (nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_protocolos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_detalhes_grupos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_dados_acesso_analise (
        analise_p IN NUMBER,
        log_acesso_p OUT SYS_REFCURSOR,
        resumo_grupos_p OUT SYS_REFCURSOR,
        tempo_total_analise_p OUT NUMBER,
        tempo_total_visualizacao_p OUT NUMBER
    );
    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER);
    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_pareceres_item (
        analise_p IN NUMBER,
        conta_proc_p IN NUMBER,
        conta_mat_p IN NUMBER,
        proc_partic_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE obter_pareceres_conta (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE obter_observacao_glosa_ocorrencia (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        ocorrencia_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE pesquisar_prestadores (estabelecimento_p IN NUMBER, nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE pesquisar_beneficiarios (nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_grupos_responsaveis (estabelecimento_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna os grupos ativos elegíveis para receber uma auditoria encaminhada. */
    PROCEDURE obter_grupos_encaminhamento (estabelecimento_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_guias_anteriores (analise_p IN NUMBER, segurado_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_honorarios_participantes (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
END interface_auditoria_consultas_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_consultas_pck AS

    PROCEDURE obter_beneficiario (
        nr_seq_analise_p    IN NUMBER,
        nr_id_transacao_p   IN NUMBER,
        c1                  OUT SYS_REFCURSOR
    ) IS
    BEGIN
        interface_auditoria_contexto_pck.obter_beneficiario(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            c1 => c1
        );
    END obter_beneficiario;

    PROCEDURE obter_lote_faturamento (
        nr_seq_analise_p    IN NUMBER,
        nr_id_transacao_p   IN NUMBER,
        c1                  OUT SYS_REFCURSOR
    ) IS
    BEGIN
        interface_auditoria_contexto_pck.obter_lote_faturamento(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            c1 => c1
        );
    END obter_lote_faturamento;

    PROCEDURE obter_contexto_tecnico (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_contexto_pck.obter_contexto_tecnico(
            nr_seq_analise_p => nr_seq_analise_p,
            nr_id_transacao_p => nr_id_transacao_p,
            c1 => c1
        );
    END obter_contexto_tecnico;

    PROCEDURE obter_tempos_analise (nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_contexto_pck.obter_tempos_analise(
            nr_seq_analise_p => nr_seq_analise_p,
            c1 => c1
        );
    END obter_tempos_analise;

    PROCEDURE obter_detalhes_grupos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_contexto_pck.obter_detalhes_grupos_analise(
            analise_p => analise_p,
            c1 => c1
        );
    END obter_detalhes_grupos_analise;

    PROCEDURE obter_dados_acesso_analise (
        analise_p IN NUMBER,
        log_acesso_p OUT SYS_REFCURSOR,
        resumo_grupos_p OUT SYS_REFCURSOR,
        tempo_total_analise_p OUT NUMBER,
        tempo_total_visualizacao_p OUT NUMBER
    ) IS
    BEGIN
        interface_auditoria_contexto_pck.obter_dados_acesso_analise(
            analise_p => analise_p,
            log_acesso_p => log_acesso_p,
            resumo_grupos_p => resumo_grupos_p,
            tempo_total_analise_p => tempo_total_analise_p,
            tempo_total_visualizacao_p => tempo_total_visualizacao_p
        );
    END obter_dados_acesso_analise;

    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_protocolos_pck.obter_detalhe_protocolo(
            nr_seq_protocolo_p => nr_seq_protocolo_p,
            c1 => c1
        );
    END obter_detalhe_protocolo;

    PROCEDURE obter_protocolos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_protocolos_pck.obter_protocolos_analise(
            analise_p => analise_p,
            c1 => c1
        );
    END obter_protocolos_analise;

    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER) IS
    BEGIN
        interface_auditoria_protocolos_pck.obter_protocolo_conta(
            auditoria_p => auditoria_p,
            conta_p => conta_p,
            protocolo_p => protocolo_p
        );
    END obter_protocolo_conta;

    PROCEDURE obter_guias_anteriores (analise_p IN NUMBER, segurado_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_protocolos_pck.obter_guias_anteriores(
            analise_p => analise_p,
            segurado_p => segurado_p,
            c1 => c1
        );
    END obter_guias_anteriores;

    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_ocorrencias_pck.obter_ocorrencias(
            analise_p => analise_p,
            conta_p => conta_p,
            c1 => c1
        );
    END obter_ocorrencias;

    PROCEDURE obter_pareceres_item (
        analise_p IN NUMBER,
        conta_proc_p IN NUMBER,
        conta_mat_p IN NUMBER,
        proc_partic_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        interface_auditoria_ocorrencias_pck.obter_pareceres_item(
            analise_p => analise_p,
            conta_proc_p => conta_proc_p,
            conta_mat_p => conta_mat_p,
            proc_partic_p => proc_partic_p,
            c1 => c1
        );
    END obter_pareceres_item;

    PROCEDURE obter_pareceres_conta (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        interface_auditoria_ocorrencias_pck.obter_pareceres_conta(
            analise_p => analise_p,
            conta_p => conta_p,
            c1 => c1
        );
    END obter_pareceres_conta;

    PROCEDURE obter_observacao_glosa_ocorrencia (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        ocorrencia_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        interface_auditoria_ocorrencias_pck.obter_observacao_glosa_ocorrencia(
            analise_p => analise_p,
            conta_p => conta_p,
            ocorrencia_p => ocorrencia_p,
            c1 => c1
        );
    END obter_observacao_glosa_ocorrencia;

    PROCEDURE pesquisar_prestadores (estabelecimento_p IN NUMBER, nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_pesquisas_pck.pesquisar_prestadores(
            estabelecimento_p => estabelecimento_p,
            nome_p => nome_p,
            c1 => c1
        );
    END pesquisar_prestadores;

    PROCEDURE pesquisar_beneficiarios (nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_pesquisas_pck.pesquisar_beneficiarios(
            nome_p => nome_p,
            c1 => c1
        );
    END pesquisar_beneficiarios;

    PROCEDURE obter_grupos_responsaveis (estabelecimento_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_pesquisas_pck.obter_grupos_responsaveis(
            estabelecimento_p => estabelecimento_p,
            c1 => c1
        );
    END obter_grupos_responsaveis;

    PROCEDURE obter_grupos_encaminhamento (estabelecimento_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_pesquisas_pck.obter_grupos_encaminhamento(
            estabelecimento_p => estabelecimento_p,
            nr_seq_grupo_atual_p => nr_seq_grupo_atual_p,
            c1 => c1
        );
    END obter_grupos_encaminhamento;

    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_honorarios_pck.obter_honorarios(
            analise_p => analise_p,
            transacao_p => transacao_p,
            c1 => c1
        );
    END obter_honorarios;

    PROCEDURE obter_honorarios_participantes (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        interface_auditoria_honorarios_pck.obter_honorarios_participantes(
            analise_p => analise_p,
            transacao_p => transacao_p,
            c1 => c1
        );
    END obter_honorarios_participantes;

END interface_auditoria_consultas_pck;
/
