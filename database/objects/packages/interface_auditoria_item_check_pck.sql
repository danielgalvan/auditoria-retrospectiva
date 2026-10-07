/* Mantém os marcadores de conferência dos itens de faturamento fora das tabelas W do Tasy. */
CREATE OR REPLACE PACKAGE interface_auditoria_item_check_pck AS
    PROCEDURE obter_status (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE marcar_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        ie_tipo_item_p IN VARCHAR2,
        nr_seq_item_origem_p IN NUMBER,
        ie_conferido_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    );
    PROCEDURE marcar_todos (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        ie_conferido_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    );
    PROCEDURE validar_finalizacao (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER
    );
END interface_auditoria_item_check_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_item_check_pck AS
    PROCEDURE validar_transacao (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER
    ) IS
        qt_transacao NUMBER;
    BEGIN
        SELECT COUNT(1)
          INTO qt_transacao
          FROM w_pls_analise_item
         WHERE nr_seq_analise = nr_seq_analise_p
           AND nr_id_transacao = nr_id_transacao_p;

        IF qt_transacao = 0 THEN
            RAISE_APPLICATION_ERROR(-20041, 'Transação de itens não encontrada para esta análise.');
        END IF;
    END validar_transacao;

    PROCEDURE validar_identificadores (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER
    ) IS
        qt_sem_identificador NUMBER;
    BEGIN
        SELECT COUNT(1)
          INTO qt_sem_identificador
          FROM w_pls_analise_item
         WHERE nr_seq_analise = nr_seq_analise_p
           AND nr_id_transacao = nr_id_transacao_p
           AND ie_tipo_linha = 'IC'
           AND nr_seq_conta IS NOT NULL
           AND nr_seq_proc_partic IS NULL
           AND nr_seq_conta_proc IS NULL
           AND nr_seq_conta_mat IS NULL;

        IF qt_sem_identificador > 0 THEN
            RAISE_APPLICATION_ERROR(
                -20044,
                'Há itens sem identificador de origem para a conferência. Itens: ' || qt_sem_identificador
            );
        END IF;
    END validar_identificadores;

    PROCEDURE obter_status (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        validar_transacao(nr_seq_analise_p, nr_id_transacao_p);
        validar_identificadores(nr_seq_analise_p, nr_id_transacao_p);

        OPEN c1 FOR
            WITH itens AS (
                SELECT DISTINCT
                       CASE WHEN nr_seq_conta_proc IS NOT NULL THEN 'P' ELSE 'M' END ie_tipo_item,
                       NVL(nr_seq_conta_proc, nr_seq_conta_mat) nr_seq_item_origem
                  FROM w_pls_analise_item
                 WHERE nr_seq_analise = nr_seq_analise_p
                   AND nr_id_transacao = nr_id_transacao_p
                   AND ie_tipo_linha = 'IC'
                   AND nr_seq_conta IS NOT NULL
                   AND nr_seq_proc_partic IS NULL
                   AND (nr_seq_conta_proc IS NOT NULL OR nr_seq_conta_mat IS NOT NULL)
            )
            SELECT i.ie_tipo_item,
                   i.nr_seq_item_origem,
                   NVL(c.ie_conferido, 'N') ie_conferido
              FROM itens i
              LEFT JOIN interface_auditoria_item_check c
                ON c.nr_seq_analise = nr_seq_analise_p
               AND c.nr_id_transacao = nr_id_transacao_p
               AND c.ie_tipo_item = i.ie_tipo_item
               AND c.nr_seq_item_origem = i.nr_seq_item_origem
             ORDER BY i.ie_tipo_item, i.nr_seq_item_origem;
    END obter_status;

    PROCEDURE marcar_item (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        ie_tipo_item_p IN VARCHAR2,
        nr_seq_item_origem_p IN NUMBER,
        ie_conferido_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    ) IS
        qt_item NUMBER;
    BEGIN
        validar_transacao(nr_seq_analise_p, nr_id_transacao_p);

        IF ie_tipo_item_p NOT IN ('P', 'M') OR ie_conferido_p NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20042, 'Dados de conferência do item inválidos.');
        END IF;

        IF ie_tipo_item_p = 'P' THEN
            SELECT COUNT(1)
              INTO qt_item
              FROM w_pls_analise_item
             WHERE nr_seq_analise = nr_seq_analise_p
               AND nr_id_transacao = nr_id_transacao_p
               AND ie_tipo_linha = 'IC'
               AND nr_seq_conta IS NOT NULL
               AND nr_seq_proc_partic IS NULL
               AND nr_seq_conta_proc = nr_seq_item_origem_p;
        ELSE
            SELECT COUNT(1)
              INTO qt_item
              FROM w_pls_analise_item
             WHERE nr_seq_analise = nr_seq_analise_p
               AND nr_id_transacao = nr_id_transacao_p
               AND ie_tipo_linha = 'IC'
               AND nr_seq_conta IS NOT NULL
               AND nr_seq_proc_partic IS NULL
               AND nr_seq_conta_proc IS NULL
               AND nr_seq_conta_mat = nr_seq_item_origem_p;
        END IF;

        IF qt_item = 0 THEN
            RAISE_APPLICATION_ERROR(-20042, 'O item não pertence à transação atual da análise.');
        END IF;

        UPDATE interface_auditoria_item_check
           SET ie_conferido = ie_conferido_p,
               nm_usuario = SUBSTR(nm_usuario_p, 1, 30),
               dt_atualizacao = SYSDATE
         WHERE nr_seq_analise = nr_seq_analise_p
           AND nr_id_transacao = nr_id_transacao_p
           AND ie_tipo_item = ie_tipo_item_p
           AND nr_seq_item_origem = nr_seq_item_origem_p;

        IF SQL%ROWCOUNT = 0 THEN
            BEGIN
                INSERT INTO interface_auditoria_item_check (
                    nr_seq_analise, nr_id_transacao, ie_tipo_item, nr_seq_item_origem,
                    ie_conferido, nm_usuario, dt_atualizacao
                ) VALUES (
                    nr_seq_analise_p, nr_id_transacao_p, ie_tipo_item_p, nr_seq_item_origem_p,
                    ie_conferido_p, SUBSTR(nm_usuario_p, 1, 30), SYSDATE
                );
            EXCEPTION
                WHEN DUP_VAL_ON_INDEX THEN
                    UPDATE interface_auditoria_item_check
                       SET ie_conferido = ie_conferido_p,
                           nm_usuario = SUBSTR(nm_usuario_p, 1, 30),
                           dt_atualizacao = SYSDATE
                     WHERE nr_seq_analise = nr_seq_analise_p
                       AND nr_id_transacao = nr_id_transacao_p
                       AND ie_tipo_item = ie_tipo_item_p
                       AND nr_seq_item_origem = nr_seq_item_origem_p;
            END;
        END IF;
    END marcar_item;

    PROCEDURE marcar_todos (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        ie_conferido_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2
    ) IS
    BEGIN
        validar_transacao(nr_seq_analise_p, nr_id_transacao_p);
        validar_identificadores(nr_seq_analise_p, nr_id_transacao_p);

        IF ie_conferido_p NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20042, 'Situação de conferência inválida.');
        END IF;

        MERGE INTO interface_auditoria_item_check c
        USING (
            SELECT DISTINCT
                   CASE WHEN nr_seq_conta_proc IS NOT NULL THEN 'P' ELSE 'M' END ie_tipo_item,
                   NVL(nr_seq_conta_proc, nr_seq_conta_mat) nr_seq_item_origem
              FROM w_pls_analise_item
             WHERE nr_seq_analise = nr_seq_analise_p
               AND nr_id_transacao = nr_id_transacao_p
               AND ie_tipo_linha = 'IC'
               AND nr_seq_conta IS NOT NULL
               AND nr_seq_proc_partic IS NULL
               AND (nr_seq_conta_proc IS NOT NULL OR nr_seq_conta_mat IS NOT NULL)
        ) i
        ON (
            c.nr_seq_analise = nr_seq_analise_p
            AND c.nr_id_transacao = nr_id_transacao_p
            AND c.ie_tipo_item = i.ie_tipo_item
            AND c.nr_seq_item_origem = i.nr_seq_item_origem
        )
        WHEN MATCHED THEN UPDATE SET
            c.ie_conferido = ie_conferido_p,
            c.nm_usuario = SUBSTR(nm_usuario_p, 1, 30),
            c.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
            nr_seq_analise, nr_id_transacao, ie_tipo_item, nr_seq_item_origem,
            ie_conferido, nm_usuario, dt_atualizacao
        ) VALUES (
            nr_seq_analise_p, nr_id_transacao_p, i.ie_tipo_item, i.nr_seq_item_origem,
            ie_conferido_p, SUBSTR(nm_usuario_p, 1, 30), SYSDATE
        );
    END marcar_todos;

    PROCEDURE validar_finalizacao (
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER
    ) IS
        qt_pendente NUMBER;
    BEGIN
        validar_transacao(nr_seq_analise_p, nr_id_transacao_p);
        validar_identificadores(nr_seq_analise_p, nr_id_transacao_p);

        FOR item_conferido IN (
            SELECT nr_seq_item_origem
              FROM interface_auditoria_item_check
             WHERE nr_seq_analise = nr_seq_analise_p
               AND nr_id_transacao = nr_id_transacao_p
             FOR UPDATE
        ) LOOP
            NULL;
        END LOOP;

        WITH itens AS (
            SELECT DISTINCT
                   CASE WHEN nr_seq_conta_proc IS NOT NULL THEN 'P' ELSE 'M' END ie_tipo_item,
                   NVL(nr_seq_conta_proc, nr_seq_conta_mat) nr_seq_item_origem
              FROM w_pls_analise_item
             WHERE nr_seq_analise = nr_seq_analise_p
               AND nr_id_transacao = nr_id_transacao_p
               AND ie_tipo_linha = 'IC'
               AND nr_seq_conta IS NOT NULL
               AND nr_seq_proc_partic IS NULL
               AND (nr_seq_conta_proc IS NOT NULL OR nr_seq_conta_mat IS NOT NULL)
        )
        SELECT COUNT(1)
          INTO qt_pendente
          FROM itens i
          LEFT JOIN interface_auditoria_item_check c
            ON c.nr_seq_analise = nr_seq_analise_p
           AND c.nr_id_transacao = nr_id_transacao_p
           AND c.ie_tipo_item = i.ie_tipo_item
           AND c.nr_seq_item_origem = i.nr_seq_item_origem
         WHERE NVL(c.ie_conferido, 'N') <> 'S';

        IF qt_pendente > 0 THEN
            RAISE_APPLICATION_ERROR(
                -20043,
                'Confira todos os itens antes de finalizar a análise. Itens pendentes: ' || qt_pendente
            );
        END IF;
    END validar_finalizacao;
END interface_auditoria_item_check_pck;
/
