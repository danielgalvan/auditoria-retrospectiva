/* Fachada das ações do ciclo de auditoria: assumir, finalizar, desvincular e reabrir uma etapa. */
/* Recebe análise, transação, grupo, usuário e estabelecimento; delega às rotinas Tasy. */
CREATE OR REPLACE PACKAGE interface_auditoria_acoes_pck AS
    /* Assume a análise e retorna a mensagem e o tipo de retorno Tasy. */
    PROCEDURE assumir (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, ds_retorno_p OUT VARCHAR2, ie_tipo_retorno_p OUT VARCHAR2);
    /* Finaliza a etapa corrente do grupo responsável. */
    PROCEDURE finalizar (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER, ds_mensagem_p OUT VARCHAR2);
    /* Desvincula o auditor atual da análise. */
    PROCEDURE desvincular (nr_seq_aud_conta_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, nr_seq_analise_p IN NUMBER, cd_estabelecimento_p IN NUMBER);
    /* Desfaz a finalização da etapa do grupo informado. */
    PROCEDURE desfazer_finalizacao (nr_seq_aud_conta_grupo_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, nr_seq_analise_p IN NUMBER, cd_estabelecimento_p IN NUMBER);
    /* Encaminha a auditoria do grupo atual para o grupo de destino selecionado. */
    PROCEDURE encaminhar (ds_observacao_p IN VARCHAR2, nr_seq_grupo_p IN NUMBER, nr_seq_analise_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER);
    /* Retorna a análise médica à etapa de Enfermagem anterior e seu auditor responsável. */
    PROCEDURE retornar_enfermagem (nr_seq_analise_p IN NUMBER, nr_seq_aud_conta_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER);
END interface_auditoria_acoes_pck;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_acoes_pck AS
    PROCEDURE assumir (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, ds_retorno_p OUT VARCHAR2, ie_tipo_retorno_p OUT VARCHAR2) IS BEGIN
        interface_assumir_auditoria(nr_seq_analise_p, nr_seq_grupo_p, nm_usuario_p, ds_retorno_p, ie_tipo_retorno_p);
    END;
    PROCEDURE finalizar (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER, ds_mensagem_p OUT VARCHAR2) IS
        pendencias_pendentes_v NUMBER;
        papel_grupo_v CHAR(1);
    BEGIN
        SELECT NVL(MAX(ie_papel), '?')
          INTO papel_grupo_v
          FROM interface_grupo_auditor_config
         WHERE cd_estabelecimento = cd_estabelecimento_p
           AND nr_seq_grupo_auditor = nr_seq_grupo_p
           AND ie_situacao = 'A';

        /* Enfermagem encaminha a etapa; o grupo médico resolve as pendências. */
        IF papel_grupo_v <> 'E' THEN
            interface_auditoria_pendencias_pck.contar_pendentes(
                nr_seq_analise_p,
                pendencias_pendentes_v
            );
            IF pendencias_pendentes_v > 0 THEN
                RAISE_APPLICATION_ERROR(
                    -20011,
                    'Resolva as ' || pendencias_pendentes_v ||
                    ' pendência(s) antes de finalizar a análise.'
                );
            END IF;
        END IF;
        interface_finalizar_analise_grupo(nr_seq_analise_p, nr_seq_grupo_p, nm_usuario_p, cd_estabelecimento_p, ds_mensagem_p);
    END;
    PROCEDURE desvincular (nr_seq_aud_conta_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, nr_seq_analise_p IN NUMBER, cd_estabelecimento_p IN NUMBER) IS BEGIN
        interface_desvincular_auditoria(nr_seq_aud_conta_grupo_p, nm_usuario_p, nr_seq_analise_p, cd_estabelecimento_p);
    END;
    PROCEDURE desfazer_finalizacao (nr_seq_aud_conta_grupo_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, nr_seq_analise_p IN NUMBER, cd_estabelecimento_p IN NUMBER) IS BEGIN
        interface_desfazer_finalizacao_analise(nr_seq_aud_conta_grupo_p, nr_seq_grupo_p, nm_usuario_p, nr_seq_analise_p, cd_estabelecimento_p);
    END;
    PROCEDURE encaminhar (ds_observacao_p IN VARCHAR2, nr_seq_grupo_p IN NUMBER, nr_seq_analise_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER) IS
    BEGIN
        IF nr_seq_grupo_p IS NULL
           OR nr_seq_grupo_atual_p IS NULL
           OR nr_seq_grupo_p = nr_seq_grupo_atual_p THEN
            RAISE_APPLICATION_ERROR(
                -20311,
                'Selecione um grupo diferente do grupo atual da auditoria.'
            );
        END IF;

        interface_encaminhar_auditoria_grupo(ds_observacao_p, nr_seq_grupo_p, nr_seq_analise_p, nr_seq_grupo_atual_p, nm_usuario_p, cd_estabelecimento_p);
    END;
    PROCEDURE retornar_enfermagem (nr_seq_analise_p IN NUMBER, nr_seq_aud_conta_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER) IS
    BEGIN
        interface_retornar_analise_enfermagem(
            nr_seq_analise_p,
            nr_seq_aud_conta_grupo_p,
            nm_usuario_p,
            cd_estabelecimento_p
        );
    END;
END interface_auditoria_acoes_pck;
/
