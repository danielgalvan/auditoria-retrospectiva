/* Fachada das ações do ciclo de auditoria: assumir, finalizar, desvincular e reabrir uma etapa. */
/* Recebe análise, transação, grupo, usuário e estabelecimento; delega às rotinas Tasy. */
CREATE OR REPLACE PACKAGE interface_auditoria_acoes_pck AS
    /* Assume a análise e retorna a mensagem e o tipo de retorno Tasy. */
    PROCEDURE assumir (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, ds_retorno_p OUT VARCHAR2, ie_tipo_retorno_p OUT VARCHAR2);
    /* Finaliza a etapa corrente do grupo responsável. */
    PROCEDURE finalizar (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER, ds_mensagem_p OUT VARCHAR2, ie_consistir_pendencias_p IN VARCHAR2 DEFAULT 'S');
    /* Finalização em lote autorizada pela aplicação para o papel Gestão; não bloqueia por pendências da interface. */
    PROCEDURE finalizar_gestor (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER, ds_mensagem_p OUT VARCHAR2);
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
    PROCEDURE finalizar (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER, ds_mensagem_p OUT VARCHAR2, ie_consistir_pendencias_p IN VARCHAR2) IS
        pendencias_pendentes_v NUMBER;
        papel_grupo_v CHAR(1);
        consistir_pendencias_v CHAR(1) := NVL(UPPER(TRIM(ie_consistir_pendencias_p)), 'S');
    BEGIN
        SELECT NVL(MAX(ie_papel), '?')
          INTO papel_grupo_v
          FROM interface_grupo_auditor_config
         WHERE cd_estabelecimento = cd_estabelecimento_p
           AND nr_seq_grupo_auditor = nr_seq_grupo_p
           AND ie_situacao = 'A';

        IF consistir_pendencias_v NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20409, 'Indicador de consistências inválido.');
        END IF;
        IF consistir_pendencias_v = 'N' AND papel_grupo_v <> 'S' THEN
            RAISE_APPLICATION_ERROR(-20410, 'A dispensa de consistências é exclusiva da Segunda Consulta.');
        END IF;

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
        interface_finalizar_analise_grupo(nr_seq_analise_p, nr_seq_grupo_p, nm_usuario_p, cd_estabelecimento_p, ds_mensagem_p, consistir_pendencias_v);
    END;
    PROCEDURE finalizar_gestor (nr_seq_analise_p IN NUMBER, nr_seq_grupo_p IN NUMBER, nm_usuario_p IN VARCHAR2, cd_estabelecimento_p IN NUMBER, ds_mensagem_p OUT VARCHAR2) IS
        grupo_elegivel_v NUMBER;
    BEGIN
        /* Revalida a elegibilidade no Oracle para não finalizar grupo encerrado, inativo
           ou fora das classificações técnicas habilitadas. */
        SELECT COUNT(*)
          INTO grupo_elegivel_v
          FROM pls_auditoria_conta_grupo historico
          JOIN pls_grupo_auditor grupo
            ON grupo.nr_sequencia = historico.nr_seq_grupo
           AND grupo.cd_estabelecimento = cd_estabelecimento_p
           AND grupo.ie_situacao = 'A'
          JOIN pls_classif_grupo_auditor classificacao_core
            ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
           AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao_core.ie_situacao = 'A'
          JOIN interface_classificacao_grupo_auditor classificacao
            ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
           AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao.ie_situacao = 'A'
         WHERE historico.nr_seq_analise = nr_seq_analise_p
           AND historico.nr_seq_grupo = nr_seq_grupo_p
           AND historico.nr_sequencia = (
               SELECT MAX(atual.nr_sequencia)
                 FROM pls_auditoria_conta_grupo atual
                WHERE atual.nr_seq_analise = historico.nr_seq_analise
                  AND atual.nr_seq_grupo = historico.nr_seq_grupo
           )
           AND historico.dt_liberacao IS NULL;

        IF grupo_elegivel_v = 0 THEN
            RAISE_APPLICATION_ERROR(
                -20408,
                'O grupo não está pendente ou não pertence às classificações técnicas habilitadas.'
            );
        END IF;

        /* A procedure interna mantém a regra segura de liberação: somente itens
           IE_PEND_GRUPO = 'S' e somente em grupo E. */
        interface_finalizar_analise_grupo(
            nr_seq_analise_p,
            nr_seq_grupo_p,
            nm_usuario_p,
            cd_estabelecimento_p,
            ds_mensagem_p
        );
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
