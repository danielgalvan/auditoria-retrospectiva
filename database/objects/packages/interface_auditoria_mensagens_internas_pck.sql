/* Gerencia mensagens internas vinculadas somente à análise. */
/* Mantém autoria, destinatários imutáveis após liberação e leitura compartilhada por grupo. */
CREATE OR REPLACE PACKAGE interface_auditoria_mensagens_internas_pck AS
    PROCEDURE criar(
        p_analise IN NUMBER,
        p_mensagem IN VARCHAR2,
        p_usuario IN VARCHAR2,
        p_seq OUT NUMBER
    );
    PROCEDURE alterar(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_mensagem IN VARCHAR2,
        p_usuario IN VARCHAR2
    );
    PROCEDURE liberar(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2,
        p_nr_seq_grupo IN NUMBER DEFAULT NULL,
        p_nm_usuario_destino IN VARCHAR2 DEFAULT NULL
    );
    PROCEDURE cancelar(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2
    );
    PROCEDURE substituir(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_mensagem IN VARCHAR2,
        p_usuario IN VARCHAR2,
        p_nova_seq OUT NUMBER
    );
    PROCEDURE confirmar_leitura(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2
    );
    PROCEDURE obter_destinatarios(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_grupos_destinatarios(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_usuarios_destinatarios(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_pendencias(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_quantidade OUT NUMBER
    );
    PROCEDURE obter_contagens_notificacao(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_pendentes OUT NUMBER,
        p_recebidas OUT NUMBER
    );
END interface_auditoria_mensagens_internas_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_mensagens_internas_pck AS
    PROCEDURE validar_acesso_auditoria(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2
    ) IS
        v_acesso NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_acesso
          FROM pls_auditoria_conta_grupo vinculo
          JOIN pls_grupo_auditor grupo
            ON grupo.nr_sequencia = vinculo.nr_seq_grupo
          JOIN pls_membro_grupo_aud membro
            ON membro.nr_seq_grupo = grupo.nr_sequencia
         WHERE vinculo.nr_seq_analise = p_analise
           AND grupo.ie_situacao = 'A'
           AND membro.ie_situacao = 'A'
           AND TRIM(membro.nm_usuario_exec) IS NOT NULL
           AND UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(TRIM(p_usuario));

        IF v_acesso = 0 THEN
            RAISE_APPLICATION_ERROR(
                -20010,
                'Você não pertence a nenhum grupo ativo desta auditoria.'
            );
        END IF;
    END validar_acesso_auditoria;

    PROCEDURE validar(p_linhas NUMBER, p_acao VARCHAR2) IS
    BEGIN
        IF p_linhas <> 1 THEN
            RAISE_APPLICATION_ERROR(
                -20002,
                'Somente o autor pode ' || p_acao || ' mensagens em rascunho.'
            );
        END IF;
    END validar;

    PROCEDURE criar(
        p_analise IN NUMBER,
        p_mensagem IN VARCHAR2,
        p_usuario IN VARCHAR2,
        p_seq OUT NUMBER
    ) IS
    BEGIN
        INSERT INTO interface_mensagem_interna_aud (
            nr_sequencia, nr_seq_analise, ds_mensagem, ie_liberada,
            nm_usuario, dt_atualizacao, nm_usuario_nrec,
            dt_atualizacao_nrec, ds_timezone
        ) VALUES (
            interface_mensagem_interna_aud_seq.NEXTVAL, p_analise,
            TRIM(p_mensagem), 'N', p_usuario, SYSDATE, p_usuario,
            SYSDATE, 'America/Sao_Paulo'
        ) RETURNING nr_sequencia INTO p_seq;
    END criar;

    PROCEDURE alterar(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_mensagem IN VARCHAR2,
        p_usuario IN VARCHAR2
    ) IS
    BEGIN
        UPDATE interface_mensagem_interna_aud
           SET ds_mensagem = TRIM(p_mensagem),
               nm_usuario = p_usuario,
               dt_atualizacao = SYSDATE
         WHERE nr_sequencia = p_seq
           AND nr_seq_analise = p_analise
           AND UPPER(nm_usuario_nrec) = UPPER(p_usuario)
           AND ie_liberada = 'N';
        validar(SQL%ROWCOUNT, 'editar');
    END alterar;

    PROCEDURE liberar(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2,
        p_nr_seq_grupo IN NUMBER,
        p_nm_usuario_destino IN VARCHAR2
    ) IS
        v_autor interface_mensagem_interna_aud.nm_usuario_nrec%TYPE;
        v_situacao interface_mensagem_interna_aud.ie_liberada%TYPE;
    BEGIN
        SAVEPOINT sp_mensagem_interna_liberar;

        SELECT nm_usuario_nrec, ie_liberada
          INTO v_autor, v_situacao
          FROM interface_mensagem_interna_aud
         WHERE nr_sequencia = p_seq
           AND nr_seq_analise = p_analise
         FOR UPDATE;

        IF UPPER(v_autor) <> UPPER(p_usuario) OR v_situacao <> 'N' THEN
            RAISE_APPLICATION_ERROR(
                -20002,
                'Somente o autor pode liberar mensagens em rascunho.'
            );
        END IF;

        validar_acesso_auditoria(p_analise, p_usuario);

        IF p_nr_seq_grupo IS NOT NULL AND p_nm_usuario_destino IS NOT NULL THEN
            RAISE_APPLICATION_ERROR(
                -20009,
                'Selecione Todos, um grupo ou um usuário, sem combinar destinatários.'
            );
        END IF;

        IF p_nm_usuario_destino IS NULL THEN
            /* Um envio para Todos cria uma entrega independente por grupo. */
            INSERT INTO interface_mensagem_interna_grupo_dest_aud (
                nr_seq_mensagem, nr_seq_grupo, dt_envio
            )
            SELECT p_seq, elegivel.nr_seq_grupo, SYSDATE
              FROM (
                    SELECT DISTINCT grupo.nr_sequencia nr_seq_grupo
                      FROM pls_auditoria_conta_grupo vinculo
                      JOIN pls_grupo_auditor grupo
                        ON grupo.nr_sequencia = vinculo.nr_seq_grupo
                      JOIN pls_classif_grupo_auditor classificacao_core
                        ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                       AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                       AND classificacao_core.ie_situacao = 'A'
                      JOIN interface_classificacao_grupo_auditor classificacao
                        ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                       AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                       AND classificacao.ie_situacao = 'A'
                     WHERE vinculo.nr_seq_analise = p_analise
                       AND grupo.ie_situacao = 'A'
                       AND (p_nr_seq_grupo IS NULL OR grupo.nr_sequencia = p_nr_seq_grupo)
                       AND EXISTS (
                               SELECT 1
                                 FROM pls_membro_grupo_aud membro
                                WHERE membro.nr_seq_grupo = grupo.nr_sequencia
                                  AND membro.ie_situacao = 'A'
                                  AND TRIM(membro.nm_usuario_exec) IS NOT NULL
                                  AND UPPER(TRIM(membro.nm_usuario_exec)) <>
                                      UPPER(TRIM(v_autor))
                           )
                   ) elegivel;

            IF SQL%ROWCOUNT = 0 THEN
                RAISE_APPLICATION_ERROR(
                    -20006,
                    'Não há destinatários elegíveis nos grupos técnicos desta análise.'
                );
            END IF;

            /* A fotografia permite confirmar a leitura mesmo se o grupo mudar depois. */
            INSERT INTO interface_mensagem_interna_grupo_membro_aud (
                nr_seq_mensagem, nr_seq_grupo, nm_usuario_destino
            )
            SELECT DISTINCT p_seq,
                            entrega.nr_seq_grupo,
                            UPPER(TRIM(membro.nm_usuario_exec))
              FROM interface_mensagem_interna_grupo_dest_aud entrega
              JOIN pls_auditoria_conta_grupo vinculo
                ON vinculo.nr_seq_analise = p_analise
               AND vinculo.nr_seq_grupo = entrega.nr_seq_grupo
              JOIN pls_membro_grupo_aud membro
                ON membro.nr_seq_grupo = entrega.nr_seq_grupo
             WHERE entrega.nr_seq_mensagem = p_seq
               AND membro.ie_situacao = 'A'
               AND TRIM(membro.nm_usuario_exec) IS NOT NULL
               AND UPPER(TRIM(membro.nm_usuario_exec)) <> UPPER(TRIM(v_autor));

            IF SQL%ROWCOUNT = 0 THEN
                RAISE_APPLICATION_ERROR(
                    -20006,
                    'Não há destinatários elegíveis nos grupos técnicos desta análise.'
                );
            END IF;
        ELSE
            /* Envio direto continua registrando um destinatário individual. */
            INSERT INTO interface_mensagem_interna_dest_aud (
                nr_seq_mensagem, nm_usuario_destino, dt_envio,
                dt_confirmacao_leitura
            )
            SELECT p_seq, elegivel.nm_usuario, SYSDATE, NULL
              FROM (
                    SELECT DISTINCT UPPER(TRIM(membro.nm_usuario_exec)) nm_usuario
                      FROM pls_auditoria_conta_grupo vinculo
                      JOIN pls_grupo_auditor grupo
                        ON grupo.nr_sequencia = vinculo.nr_seq_grupo
                      JOIN pls_classif_grupo_auditor classificacao_core
                        ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                       AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                       AND classificacao_core.ie_situacao = 'A'
                      JOIN interface_classificacao_grupo_auditor classificacao
                        ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                       AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                       AND classificacao.ie_situacao = 'A'
                      JOIN pls_membro_grupo_aud membro
                        ON membro.nr_seq_grupo = grupo.nr_sequencia
                     WHERE vinculo.nr_seq_analise = p_analise
                       AND grupo.ie_situacao = 'A'
                       AND membro.ie_situacao = 'A'
                       AND TRIM(membro.nm_usuario_exec) IS NOT NULL
                       AND UPPER(TRIM(membro.nm_usuario_exec)) <> UPPER(TRIM(v_autor))
                       AND UPPER(TRIM(membro.nm_usuario_exec)) =
                           UPPER(TRIM(p_nm_usuario_destino))
                   ) elegivel;

            IF SQL%ROWCOUNT = 0 THEN
                RAISE_APPLICATION_ERROR(
                    -20006,
                    'Não há destinatários elegíveis nos grupos técnicos desta análise.'
                );
            END IF;
        END IF;

        UPDATE interface_mensagem_interna_aud
           SET ie_liberada = 'S',
               nm_usuario = p_usuario,
               dt_atualizacao = SYSDATE
         WHERE nr_sequencia = p_seq
           AND nr_seq_analise = p_analise
           AND UPPER(nm_usuario_nrec) = UPPER(p_usuario)
           AND ie_liberada = 'N';
        validar(SQL%ROWCOUNT, 'liberar');
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            ROLLBACK TO sp_mensagem_interna_liberar;
            RAISE_APPLICATION_ERROR(
                -20002,
                'Somente o autor pode liberar mensagens em rascunho.'
            );
        WHEN OTHERS THEN
            ROLLBACK TO sp_mensagem_interna_liberar;
            RAISE;
    END liberar;

    PROCEDURE cancelar(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2
    ) IS
    BEGIN
        UPDATE interface_mensagem_interna_aud
           SET ie_liberada = 'C',
               nm_usuario = p_usuario,
               dt_atualizacao = SYSDATE
         WHERE nr_sequencia = p_seq
           AND nr_seq_analise = p_analise
           AND UPPER(nm_usuario_nrec) = UPPER(p_usuario)
           AND ie_liberada = 'S';
        IF SQL%ROWCOUNT <> 1 THEN
            RAISE_APPLICATION_ERROR(
                -20004,
                'Somente o autor pode cancelar mensagens liberadas.'
            );
        END IF;
    END cancelar;

    PROCEDURE substituir(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_mensagem IN VARCHAR2,
        p_usuario IN VARCHAR2,
        p_nova_seq OUT NUMBER
    ) IS
    BEGIN
        SAVEPOINT sp_mensagem_interna_substituir;
        UPDATE interface_mensagem_interna_aud
           SET ie_liberada = 'C',
               nm_usuario = p_usuario,
               dt_atualizacao = SYSDATE
         WHERE nr_sequencia = p_seq
           AND nr_seq_analise = p_analise
           AND UPPER(nm_usuario_nrec) = UPPER(p_usuario)
           AND ie_liberada = 'S';
        IF SQL%ROWCOUNT <> 1 THEN
            RAISE_APPLICATION_ERROR(
                -20005,
                'Somente o autor pode substituir mensagens liberadas.'
            );
        END IF;

        INSERT INTO interface_mensagem_interna_aud (
            nr_sequencia, nr_seq_analise, ds_mensagem, ie_liberada,
            nm_usuario, dt_atualizacao, nm_usuario_nrec,
            dt_atualizacao_nrec, ds_timezone
        ) VALUES (
            interface_mensagem_interna_aud_seq.NEXTVAL, p_analise,
            TRIM(p_mensagem), 'N', p_usuario, SYSDATE, p_usuario,
            SYSDATE, 'America/Sao_Paulo'
        ) RETURNING nr_sequencia INTO p_nova_seq;

        UPDATE interface_mensagem_interna_aud
           SET nr_seq_mensagem_substituta = p_nova_seq
         WHERE nr_sequencia = p_seq
           AND nr_seq_analise = p_analise;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK TO sp_mensagem_interna_substituir;
            RAISE;
    END substituir;

    PROCEDURE confirmar_leitura(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2
    ) IS
        v_linhas NUMBER := 0;
    BEGIN
        UPDATE interface_mensagem_interna_dest_aud destinatario
           SET dt_confirmacao_leitura = NVL(dt_confirmacao_leitura, SYSDATE)
         WHERE destinatario.nr_seq_mensagem = p_seq
           AND UPPER(destinatario.nm_usuario_destino) = UPPER(p_usuario)
           AND EXISTS (
                   SELECT 1
                     FROM interface_mensagem_interna_aud mensagem
                    WHERE mensagem.nr_sequencia = destinatario.nr_seq_mensagem
                      AND mensagem.nr_seq_analise = p_analise
                      AND mensagem.ie_liberada = 'S'
                      AND UPPER(TRIM(mensagem.nm_usuario_nrec)) <> UPPER(TRIM(p_usuario))
               );

        v_linhas := SQL%ROWCOUNT;

        /* Uma leitura confirma, de uma vez, cada grupo destinatário do usuário. */
        UPDATE interface_mensagem_interna_grupo_dest_aud entrega
           SET dt_confirmacao_leitura = NVL(dt_confirmacao_leitura, SYSDATE),
               nm_usuario_leitura = NVL(nm_usuario_leitura, UPPER(TRIM(p_usuario)))
         WHERE entrega.nr_seq_mensagem = p_seq
           AND EXISTS (
                   SELECT 1
                     FROM interface_mensagem_interna_grupo_membro_aud membro
                     JOIN interface_mensagem_interna_aud mensagem
                       ON mensagem.nr_sequencia = membro.nr_seq_mensagem
                    WHERE membro.nr_seq_mensagem = entrega.nr_seq_mensagem
                      AND membro.nr_seq_grupo = entrega.nr_seq_grupo
                      AND UPPER(TRIM(membro.nm_usuario_destino)) = UPPER(TRIM(p_usuario))
                      AND mensagem.nr_seq_analise = p_analise
                      AND mensagem.ie_liberada = 'S'
                      AND UPPER(TRIM(mensagem.nm_usuario_nrec)) <> UPPER(TRIM(p_usuario))
               );

        v_linhas := v_linhas + SQL%ROWCOUNT;
        IF v_linhas = 0 THEN
            RAISE_APPLICATION_ERROR(
                -20007,
                'A mensagem não está liberada para leitura ou o usuário não é destinatário.'
            );
        END IF;
    END confirmar_leitura;

    PROCEDURE obter_destinatarios(
        p_analise IN NUMBER,
        p_seq IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
        v_autor interface_mensagem_interna_aud.nm_usuario_nrec%TYPE;
    BEGIN
        SELECT nm_usuario_nrec
          INTO v_autor
          FROM interface_mensagem_interna_aud
         WHERE nr_sequencia = p_seq
           AND nr_seq_analise = p_analise;
        IF UPPER(v_autor) <> UPPER(p_usuario) THEN
            RAISE_APPLICATION_ERROR(
                -20008,
                'Somente o autor pode consultar os destinatários.'
            );
        END IF;

        OPEN p_cursor FOR
            SELECT destinatario.ie_tipo,
                   destinatario.id_destinatario,
                   destinatario.nm_usuario_destino,
                   destinatario.ds_destinatario,
                   destinatario.dt_confirmacao_leitura,
                   destinatario.ds_usuario_leitura
              FROM (
                    SELECT 'USER' ie_tipo,
                           destinatario.nm_usuario_destino id_destinatario,
                           destinatario.nm_usuario_destino,
                           SUBSTR(obter_nome_usuario(destinatario.nm_usuario_destino), 1, 80)
                               ds_destinatario,
                           destinatario.dt_confirmacao_leitura,
                           CAST(NULL AS VARCHAR2(80)) ds_usuario_leitura
                      FROM interface_mensagem_interna_dest_aud destinatario
                     WHERE destinatario.nr_seq_mensagem = p_seq
                       AND UPPER(TRIM(destinatario.nm_usuario_destino)) <>
                           UPPER(TRIM(v_autor))
                    UNION ALL
                    SELECT 'GROUP' ie_tipo,
                           TO_CHAR(entrega.nr_seq_grupo) id_destinatario,
                           CAST(NULL AS VARCHAR2(100)) nm_usuario_destino,
                           NVL(grupo.nm_grupo_auditor, TO_CHAR(entrega.nr_seq_grupo))
                               ds_destinatario,
                           entrega.dt_confirmacao_leitura,
                           CASE
                               WHEN entrega.nm_usuario_leitura IS NOT NULL
                               THEN SUBSTR(
                                   obter_nome_usuario(entrega.nm_usuario_leitura), 1, 80
                               )
                           END ds_usuario_leitura
                      FROM interface_mensagem_interna_grupo_dest_aud entrega
                      LEFT JOIN pls_grupo_auditor grupo
                        ON grupo.nr_sequencia = entrega.nr_seq_grupo
                     WHERE entrega.nr_seq_mensagem = p_seq
                   ) destinatario
             ORDER BY destinatario.ie_tipo,
                      UPPER(destinatario.ds_destinatario),
                      destinatario.id_destinatario;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(
                -20008,
                'Somente o autor pode consultar os destinatários.'
            );
    END obter_destinatarios;

    PROCEDURE obter_grupos_destinatarios(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        validar_acesso_auditoria(p_analise, p_usuario);

        OPEN p_cursor FOR
            SELECT DISTINCT grupo.nr_sequencia,
                            grupo.nm_grupo_auditor
              FROM pls_auditoria_conta_grupo vinculo
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_sequencia = vinculo.nr_seq_grupo
              JOIN pls_classif_grupo_auditor classificacao_core
                ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
               AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao_core.ie_situacao = 'A'
              JOIN interface_classificacao_grupo_auditor classificacao
                ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao.ie_situacao = 'A'
             WHERE vinculo.nr_seq_analise = p_analise
               AND grupo.ie_situacao = 'A'
             ORDER BY grupo.nm_grupo_auditor, grupo.nr_sequencia;
    END obter_grupos_destinatarios;

    PROCEDURE obter_usuarios_destinatarios(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        validar_acesso_auditoria(p_analise, p_usuario);

        OPEN p_cursor FOR
            SELECT elegivel.nm_usuario,
                   SUBSTR(obter_nome_usuario(elegivel.nm_usuario), 1, 80)
              FROM (
                    SELECT DISTINCT UPPER(TRIM(membro.nm_usuario_exec)) nm_usuario
                      FROM pls_auditoria_conta_grupo vinculo
                      JOIN pls_grupo_auditor grupo
                        ON grupo.nr_sequencia = vinculo.nr_seq_grupo
                      JOIN pls_classif_grupo_auditor classificacao_core
                        ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                       AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                       AND classificacao_core.ie_situacao = 'A'
                      JOIN interface_classificacao_grupo_auditor classificacao
                        ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                       AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                       AND classificacao.ie_situacao = 'A'
                      JOIN pls_membro_grupo_aud membro
                        ON membro.nr_seq_grupo = grupo.nr_sequencia
                     WHERE vinculo.nr_seq_analise = p_analise
                       AND grupo.ie_situacao = 'A'
                       AND membro.ie_situacao = 'A'
                       AND TRIM(membro.nm_usuario_exec) IS NOT NULL
                       AND UPPER(TRIM(membro.nm_usuario_exec)) <> UPPER(TRIM(p_usuario))
                   ) elegivel
             ORDER BY UPPER(obter_nome_usuario(elegivel.nm_usuario)),
                      elegivel.nm_usuario;
    END obter_usuarios_destinatarios;

    PROCEDURE obter(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            WITH entregas AS (
                SELECT destinatario.nr_seq_mensagem,
                       destinatario.dt_confirmacao_leitura,
                       'USER' ie_tipo
                  FROM interface_mensagem_interna_dest_aud destinatario
                  JOIN interface_mensagem_interna_aud mensagem
                    ON mensagem.nr_sequencia = destinatario.nr_seq_mensagem
                 WHERE mensagem.nr_seq_analise = p_analise
                   AND UPPER(TRIM(destinatario.nm_usuario_destino)) <>
                       UPPER(TRIM(mensagem.nm_usuario_nrec))
                UNION ALL
                SELECT entrega.nr_seq_mensagem,
                       entrega.dt_confirmacao_leitura,
                       'GROUP' ie_tipo
                  FROM interface_mensagem_interna_grupo_dest_aud entrega
                  JOIN interface_mensagem_interna_aud mensagem
                    ON mensagem.nr_sequencia = entrega.nr_seq_mensagem
                 WHERE mensagem.nr_seq_analise = p_analise
            ), resumo_autor AS (
                SELECT nr_seq_mensagem,
                       COUNT(*) qt_destinatarios,
                       COUNT(CASE WHEN dt_confirmacao_leitura IS NOT NULL THEN 1 END) qt_lidos,
                       COUNT(CASE WHEN ie_tipo = 'GROUP' THEN 1 END) qt_grupos,
                       COUNT(CASE WHEN ie_tipo = 'USER' THEN 1 END) qt_usuarios
                  FROM entregas
                 GROUP BY nr_seq_mensagem
            ), entregas_usuario AS (
                SELECT destinatario.nr_seq_mensagem,
                       destinatario.dt_confirmacao_leitura,
                       'USER' ie_tipo
                  FROM interface_mensagem_interna_dest_aud destinatario
                  JOIN interface_mensagem_interna_aud mensagem
                    ON mensagem.nr_sequencia = destinatario.nr_seq_mensagem
                 WHERE mensagem.nr_seq_analise = p_analise
                   AND UPPER(TRIM(destinatario.nm_usuario_destino)) = UPPER(TRIM(p_usuario))
                   AND UPPER(TRIM(destinatario.nm_usuario_destino)) <>
                       UPPER(TRIM(mensagem.nm_usuario_nrec))
                UNION ALL
                SELECT entrega.nr_seq_mensagem,
                       entrega.dt_confirmacao_leitura,
                       'GROUP' ie_tipo
                  FROM interface_mensagem_interna_grupo_dest_aud entrega
                  JOIN interface_mensagem_interna_grupo_membro_aud membro
                    ON membro.nr_seq_mensagem = entrega.nr_seq_mensagem
                   AND membro.nr_seq_grupo = entrega.nr_seq_grupo
                  JOIN interface_mensagem_interna_aud mensagem
                    ON mensagem.nr_sequencia = entrega.nr_seq_mensagem
                 WHERE mensagem.nr_seq_analise = p_analise
                   AND UPPER(TRIM(membro.nm_usuario_destino)) = UPPER(TRIM(p_usuario))
                   AND UPPER(TRIM(mensagem.nm_usuario_nrec)) <> UPPER(TRIM(p_usuario))
            ), resumo_usuario AS (
                SELECT nr_seq_mensagem,
                       COUNT(*) qt_entregas,
                       COUNT(CASE WHEN dt_confirmacao_leitura IS NULL THEN 1 END)
                           qt_pendentes,
                       COUNT(CASE WHEN dt_confirmacao_leitura IS NOT NULL THEN 1 END) qt_lidos,
                       COUNT(CASE WHEN ie_tipo = 'GROUP' THEN 1 END) qt_grupos,
                       COUNT(CASE
                           WHEN ie_tipo = 'GROUP'
                            AND dt_confirmacao_leitura IS NOT NULL
                           THEN 1
                       END) qt_grupos_lidos,
                       MAX(dt_confirmacao_leitura) dt_ultima_leitura
                  FROM entregas_usuario
                 GROUP BY nr_seq_mensagem
            )
            SELECT mensagem.nr_sequencia,
                   mensagem.nr_seq_mensagem_substituta,
                   mensagem.ds_mensagem,
                   mensagem.ie_liberada,
                   SUBSTR(obter_nome_usuario(mensagem.nm_usuario_nrec), 1, 80),
                   mensagem.nm_usuario_nrec,
                   mensagem.dt_atualizacao_nrec,
                   mensagem.dt_atualizacao,
                   CASE WHEN resumo_usuario.nr_seq_mensagem IS NULL THEN 'N' ELSE 'S' END,
                   CASE
                       WHEN resumo_usuario.qt_pendentes = 0
                       THEN resumo_usuario.dt_ultima_leitura
                   END,
                   CASE
                       WHEN UPPER(TRIM(mensagem.nm_usuario_nrec)) = UPPER(TRIM(p_usuario))
                       THEN NVL(resumo_leituras.qt_destinatarios, 0)
                       ELSE NULL
                   END,
                   CASE
                       WHEN UPPER(TRIM(mensagem.nm_usuario_nrec)) = UPPER(TRIM(p_usuario))
                       THEN NVL(resumo_leituras.qt_lidos, 0)
                       ELSE NULL
                   END,
                   CASE
                       WHEN UPPER(TRIM(mensagem.nm_usuario_nrec)) = UPPER(TRIM(p_usuario))
                       THEN CASE
                           WHEN NVL(resumo_leituras.qt_grupos, 0) > 0
                            AND NVL(resumo_leituras.qt_usuarios, 0) = 0
                           THEN 'GROUP'
                           WHEN NVL(resumo_leituras.qt_usuarios, 0) > 0
                            AND NVL(resumo_leituras.qt_grupos, 0) = 0
                           THEN 'USER'
                           WHEN NVL(resumo_leituras.qt_destinatarios, 0) > 0
                           THEN 'MIXED'
                       END
                   END,
                   NVL(resumo_usuario.qt_grupos, 0),
                   NVL(resumo_usuario.qt_grupos_lidos, 0)
              FROM interface_mensagem_interna_aud mensagem
              LEFT JOIN resumo_usuario
                ON resumo_usuario.nr_seq_mensagem = mensagem.nr_sequencia
              LEFT JOIN (
                  SELECT nr_seq_mensagem,
                         qt_destinatarios,
                         qt_lidos,
                         qt_grupos,
                         qt_usuarios
                    FROM resumo_autor
              ) resumo_leituras
                ON resumo_leituras.nr_seq_mensagem = mensagem.nr_sequencia
             WHERE mensagem.nr_seq_analise = p_analise
               AND (
                   UPPER(mensagem.nm_usuario_nrec) = UPPER(p_usuario)
                   OR (
                       resumo_usuario.nr_seq_mensagem IS NOT NULL
                       AND (
                           mensagem.ie_liberada = 'S'
                           OR (
                               mensagem.ie_liberada = 'C'
                               AND resumo_usuario.qt_lidos > 0
                           )
                       )
                   )
                   /* Preserva a visualização de mensagens liberadas anteriores ao snapshot. */
                   OR (
                       mensagem.ie_liberada = 'S'
                       AND NOT EXISTS (
                           SELECT 1
                             FROM interface_mensagem_interna_dest_aud qualquer_destinatario
                            WHERE qualquer_destinatario.nr_seq_mensagem = mensagem.nr_sequencia
                       )
                       AND NOT EXISTS (
                            SELECT 1
                              FROM interface_mensagem_interna_grupo_dest_aud qualquer_entrega
                             WHERE qualquer_entrega.nr_seq_mensagem = mensagem.nr_sequencia
                        )
                   )
               )
             ORDER BY mensagem.dt_atualizacao_nrec DESC,
                      mensagem.nr_sequencia DESC;
    END obter;

    PROCEDURE obter_pendencias(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_quantidade OUT NUMBER
    ) IS
    BEGIN
        WITH entregas_usuario AS (
            SELECT destinatario.nr_seq_mensagem,
                   destinatario.dt_confirmacao_leitura
              FROM interface_mensagem_interna_dest_aud destinatario
             WHERE UPPER(TRIM(destinatario.nm_usuario_destino)) = UPPER(TRIM(p_usuario))
            UNION ALL
            SELECT entrega.nr_seq_mensagem,
                   entrega.dt_confirmacao_leitura
              FROM interface_mensagem_interna_grupo_dest_aud entrega
              JOIN interface_mensagem_interna_grupo_membro_aud membro
                ON membro.nr_seq_mensagem = entrega.nr_seq_mensagem
               AND membro.nr_seq_grupo = entrega.nr_seq_grupo
             WHERE UPPER(TRIM(membro.nm_usuario_destino)) = UPPER(TRIM(p_usuario))
        )
        SELECT COUNT(DISTINCT mensagem.nr_sequencia)
          INTO p_quantidade
          FROM interface_mensagem_interna_aud mensagem
          JOIN entregas_usuario entrega
            ON entrega.nr_seq_mensagem = mensagem.nr_sequencia
         WHERE mensagem.nr_seq_analise = p_analise
           AND mensagem.ie_liberada = 'S'
           AND UPPER(TRIM(mensagem.nm_usuario_nrec)) <> UPPER(TRIM(p_usuario))
           AND entrega.dt_confirmacao_leitura IS NULL;
    END obter_pendencias;

    PROCEDURE obter_contagens_notificacao(
        p_analise IN NUMBER,
        p_usuario IN VARCHAR2,
        p_pendentes OUT NUMBER,
        p_recebidas OUT NUMBER
    ) IS
    BEGIN
        WITH entregas_usuario AS (
            SELECT destinatario.nr_seq_mensagem,
                   destinatario.dt_confirmacao_leitura
              FROM interface_mensagem_interna_dest_aud destinatario
             WHERE UPPER(TRIM(destinatario.nm_usuario_destino)) = UPPER(TRIM(p_usuario))
            UNION ALL
            SELECT entrega.nr_seq_mensagem,
                   entrega.dt_confirmacao_leitura
              FROM interface_mensagem_interna_grupo_dest_aud entrega
              JOIN interface_mensagem_interna_grupo_membro_aud membro
                ON membro.nr_seq_mensagem = entrega.nr_seq_mensagem
               AND membro.nr_seq_grupo = entrega.nr_seq_grupo
             WHERE UPPER(TRIM(membro.nm_usuario_destino)) = UPPER(TRIM(p_usuario))
        )
        SELECT COUNT(DISTINCT CASE
                   WHEN mensagem.ie_liberada = 'S'
                    AND entrega.dt_confirmacao_leitura IS NULL
                   THEN mensagem.nr_sequencia
               END),
               COUNT(DISTINCT CASE
                   WHEN mensagem.ie_liberada = 'S'
                     OR (mensagem.ie_liberada = 'C'
                         AND entrega.dt_confirmacao_leitura IS NOT NULL)
                   THEN mensagem.nr_sequencia
               END)
          INTO p_pendentes, p_recebidas
          FROM interface_mensagem_interna_aud mensagem
          JOIN entregas_usuario entrega
            ON entrega.nr_seq_mensagem = mensagem.nr_sequencia
         WHERE mensagem.nr_seq_analise = p_analise
           AND UPPER(TRIM(mensagem.nm_usuario_nrec)) <> UPPER(TRIM(p_usuario));
    END obter_contagens_notificacao;
END interface_auditoria_mensagens_internas_pck;
/
