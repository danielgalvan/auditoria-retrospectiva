/*
 * Mantém as classificações de grupos de auditoria habilitadas na aplicação.
 * PLS_CLASSIF_GRUPO_AUDITOR é consultada somente como catálogo do core.
 */
CREATE OR REPLACE PACKAGE interface_cadastro_classif_grupo_pck AS
    /* Lista as classificações ativas do core e informa se estão habilitadas na interface. */
    PROCEDURE obter_catalogo(
        p_estabelecimento IN NUMBER,
        p_cursor          OUT SYS_REFCURSOR
    );

    /* Lista as classificações ativas configuradas para uso na aplicação. */
    PROCEDURE obter_habilitadas(
        p_estabelecimento IN NUMBER,
        p_cursor          OUT SYS_REFCURSOR
    );

    /* Habilita uma classificação ativa do catálogo ou reativa uma configuração inativa. */
    PROCEDURE habilitar(
        p_classificacao  IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_usuario        IN VARCHAR2,
        p_sequencia      OUT NUMBER
    );

    /* Inativa uma classificação, preservando o histórico de configuração. */
    PROCEDURE inativar(
        p_classificacao IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_usuario       IN VARCHAR2
    );

    /* Exclui a classificação configurada e os papéis de grupos vinculados. */
    PROCEDURE excluir(
        p_classificacao IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_grupos_excluidos OUT NUMBER
    );
END interface_cadastro_classif_grupo_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_classif_grupo_pck AS
    PROCEDURE obter_catalogo(
        p_estabelecimento IN NUMBER,
        p_cursor          OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT classificacao.nr_sequencia,
                   classificacao.ds_classificacao,
                   classificacao.cd_estabelecimento,
                   classificacao.ie_situacao,
                   configuracao.nr_sequencia nr_seq_configuracao,
                   NVL(configuracao.ie_situacao, 'I') ie_situacao_configuracao,
                   CASE
                       WHEN configuracao.ie_situacao = 'A' THEN 'S'
                       ELSE 'N'
                   END ie_habilitada
              FROM pls_classif_grupo_auditor classificacao
              LEFT JOIN interface_classificacao_grupo_auditor configuracao
                ON configuracao.nr_seq_classificacao = classificacao.nr_sequencia
               AND configuracao.cd_estabelecimento = classificacao.cd_estabelecimento
             WHERE classificacao.cd_estabelecimento = p_estabelecimento
               AND classificacao.ie_situacao = 'A'
             ORDER BY classificacao.ds_classificacao, classificacao.nr_sequencia;
    END obter_catalogo;

    PROCEDURE obter_habilitadas(
        p_estabelecimento IN NUMBER,
        p_cursor          OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT configuracao.nr_sequencia,
                   configuracao.nr_seq_classificacao,
                   classificacao.ds_classificacao,
                   classificacao.cd_estabelecimento,
                   configuracao.ie_situacao,
                   configuracao.nm_usuario,
                   configuracao.dt_criacao,
                   configuracao.dt_atualizacao
              FROM interface_classificacao_grupo_auditor configuracao
              JOIN pls_classif_grupo_auditor classificacao
                ON classificacao.nr_sequencia = configuracao.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = configuracao.cd_estabelecimento
             WHERE classificacao.cd_estabelecimento = p_estabelecimento
               AND classificacao.ie_situacao = 'A'
               AND configuracao.ie_situacao = 'A'
             ORDER BY classificacao.ds_classificacao, classificacao.nr_sequencia;
    END obter_habilitadas;

    PROCEDURE habilitar(
        p_classificacao   IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_usuario         IN VARCHAR2,
        p_sequencia       OUT NUMBER
    ) IS
        v_existe NUMBER;
    BEGIN
        IF p_classificacao IS NULL OR p_estabelecimento IS NULL THEN
            RAISE_APPLICATION_ERROR(-20001, 'Informe a classificação e o estabelecimento.');
        END IF;

        SELECT COUNT(*)
          INTO v_existe
          FROM pls_classif_grupo_auditor classificacao
         WHERE classificacao.nr_sequencia = p_classificacao
           AND classificacao.cd_estabelecimento = p_estabelecimento
           AND classificacao.ie_situacao = 'A';

        IF v_existe = 0 THEN
            RAISE_APPLICATION_ERROR(-20002, 'Classificação ativa não encontrada para o estabelecimento informado.');
        END IF;

        MERGE INTO interface_classificacao_grupo_auditor destino
        USING (
            SELECT p_classificacao nr_seq_classificacao,
                   p_estabelecimento cd_estabelecimento
              FROM dual
        ) origem
           ON (destino.nr_seq_classificacao = origem.nr_seq_classificacao
           AND destino.cd_estabelecimento = origem.cd_estabelecimento)
        WHEN MATCHED THEN
            UPDATE SET destino.ie_situacao = 'A',
                       destino.nm_usuario = p_usuario,
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (
                nr_sequencia,
                cd_estabelecimento,
                nr_seq_classificacao,
                ie_situacao,
                nm_usuario,
                dt_criacao,
                dt_atualizacao
            )
            VALUES (
                interface_classif_grupo_auditor_seq.NEXTVAL,
                p_estabelecimento,
                p_classificacao,
                'A',
                p_usuario,
                SYSDATE,
                SYSDATE
            );

        SELECT nr_sequencia
          INTO p_sequencia
         FROM interface_classificacao_grupo_auditor
         WHERE nr_seq_classificacao = p_classificacao
           AND cd_estabelecimento = p_estabelecimento;
    END habilitar;

    PROCEDURE inativar(
        p_classificacao IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_usuario       IN VARCHAR2
    ) IS
    BEGIN
        UPDATE interface_classificacao_grupo_auditor
           SET ie_situacao = 'I',
               nm_usuario = p_usuario,
               dt_atualizacao = SYSDATE
         WHERE nr_seq_classificacao = p_classificacao
           AND cd_estabelecimento = p_estabelecimento
           AND ie_situacao = 'A';

        IF SQL%ROWCOUNT <> 1 THEN
            RAISE_APPLICATION_ERROR(-20003, 'Classificação habilitada não encontrada.');
        END IF;
    END inativar;

    PROCEDURE excluir(
        p_classificacao IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_grupos_excluidos OUT NUMBER
    ) IS
    BEGIN
        SAVEPOINT sp_excluir_classif_grupo;

        DELETE FROM interface_grupo_auditor_config
         WHERE nr_seq_classificacao = p_classificacao
           AND cd_estabelecimento = p_estabelecimento;
        p_grupos_excluidos := SQL%ROWCOUNT;

        DELETE FROM interface_classificacao_grupo_auditor
         WHERE nr_seq_classificacao = p_classificacao
           AND cd_estabelecimento = p_estabelecimento;

        IF SQL%ROWCOUNT <> 1 THEN
            RAISE_APPLICATION_ERROR(-20004, 'Classificação configurada não encontrada.');
        END IF;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK TO sp_excluir_classif_grupo;
            RAISE;
    END excluir;
END interface_cadastro_classif_grupo_pck;
/
