/*
 * Consulta grupos ativos do core e mantém seus papéis na interface.
 * PLS_GRUPO_AUDITOR é consultada somente como catálogo do core.
 */
CREATE OR REPLACE PACKAGE interface_cadastro_grupo_auditor_pck AS
    /* Lista os grupos ativos da classificação, com o papel configurado quando existir. */
    PROCEDURE obter_grupos(
        p_classificacao  IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_cursor         OUT SYS_REFCURSOR
    );

    /* Inclui ou atualiza o papel de um grupo ativo da classificação habilitada. */
    PROCEDURE salvar_papel(
        p_classificacao  IN NUMBER,
        p_grupo          IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_papel          IN CHAR,
        p_usuario        IN VARCHAR2,
        p_sequencia      OUT NUMBER
    );

    /* Inativa a configuração do grupo, preservando o histórico. */
    PROCEDURE inativar_papel(
        p_classificacao IN NUMBER,
        p_grupo         IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_usuario       IN VARCHAR2
    );

    /* Exclui fisicamente a configuração do papel do grupo. */
    PROCEDURE excluir_papel(
        p_classificacao IN NUMBER,
        p_grupo         IN NUMBER,
        p_estabelecimento IN NUMBER
    );
END interface_cadastro_grupo_auditor_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_grupo_auditor_pck AS
    PROCEDURE obter_grupos(
        p_classificacao   IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_cursor          OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT grupo.nr_sequencia,
                   grupo.nm_grupo_auditor,
                   grupo.nr_seq_classificacao,
                   grupo.cd_estabelecimento,
                   configuracao.nr_sequencia nr_seq_configuracao,
                   configuracao.ie_papel,
                   CASE configuracao.ie_papel
                       WHEN 'G' THEN 'Gestão'
                       WHEN 'E' THEN 'Enfermagem'
                       WHEN 'M' THEN 'Médica'
                       WHEN 'S' THEN 'Análise de Segunda Consulta'
                   END ds_papel,
                   NVL(configuracao.ie_situacao, 'I') ie_situacao_configuracao,
                   CASE
                       WHEN configuracao.ie_situacao = 'A' THEN 'S'
                       ELSE 'N'
                   END ie_configurado
              FROM pls_grupo_auditor grupo
              JOIN pls_classif_grupo_auditor classificacao_core
                ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
               AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao_core.ie_situacao = 'A'
              JOIN interface_classificacao_grupo_auditor classificacao
                ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao.ie_situacao = 'A'
              LEFT JOIN interface_grupo_auditor_config configuracao
                ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
               AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
             WHERE grupo.nr_seq_classificacao = p_classificacao
               AND grupo.cd_estabelecimento = p_estabelecimento
               AND grupo.ie_situacao = 'A'
             ORDER BY grupo.nm_grupo_auditor, grupo.nr_sequencia;
    END obter_grupos;

    PROCEDURE salvar_papel(
        p_classificacao   IN NUMBER,
        p_grupo           IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_papel           IN CHAR,
        p_usuario         IN VARCHAR2,
        p_sequencia       OUT NUMBER
    ) IS
        v_classificacao_habilitada NUMBER;
        v_grupo_existe              NUMBER;
        v_papel                     CHAR(1) := UPPER(TRIM(p_papel));
    BEGIN
        IF p_classificacao IS NULL OR p_grupo IS NULL OR p_estabelecimento IS NULL THEN
            RAISE_APPLICATION_ERROR(-20011, 'Informe a classificação, o grupo e o estabelecimento.');
        END IF;

        IF v_papel IS NULL OR v_papel NOT IN ('G', 'E', 'M', 'S') THEN
            RAISE_APPLICATION_ERROR(
                -20012,
                'O papel deve ser Gestão, Enfermagem, Médica ou Análise de Segunda Consulta.'
            );
        END IF;

        SELECT COUNT(*)
          INTO v_classificacao_habilitada
          FROM interface_classificacao_grupo_auditor configuracao
         JOIN pls_classif_grupo_auditor classificacao_core
            ON classificacao_core.nr_sequencia = configuracao.nr_seq_classificacao
           AND classificacao_core.cd_estabelecimento = p_estabelecimento
           AND classificacao_core.ie_situacao = 'A'
         WHERE configuracao.nr_seq_classificacao = p_classificacao
           AND configuracao.cd_estabelecimento = p_estabelecimento
           AND configuracao.ie_situacao = 'A';

        IF v_classificacao_habilitada = 0 THEN
            RAISE_APPLICATION_ERROR(-20013, 'Classificação não está habilitada na aplicação.');
        END IF;

        SELECT COUNT(*)
          INTO v_grupo_existe
          FROM pls_grupo_auditor grupo
         WHERE grupo.nr_sequencia = p_grupo
           AND grupo.nr_seq_classificacao = p_classificacao
           AND grupo.cd_estabelecimento = p_estabelecimento
           AND grupo.ie_situacao = 'A';

        IF v_grupo_existe = 0 THEN
            RAISE_APPLICATION_ERROR(-20014, 'Grupo ativo não encontrado para a classificação e o estabelecimento informados.');
        END IF;

        MERGE INTO interface_grupo_auditor_config destino
        USING (
            SELECT p_classificacao nr_seq_classificacao,
                   p_grupo nr_seq_grupo_auditor,
                   p_estabelecimento cd_estabelecimento
              FROM dual
        ) origem
           ON (destino.nr_seq_grupo_auditor = origem.nr_seq_grupo_auditor
           AND destino.cd_estabelecimento = origem.cd_estabelecimento)
        WHEN MATCHED THEN
            UPDATE SET destino.nr_seq_classificacao = origem.nr_seq_classificacao,
                       destino.ie_papel = v_papel,
                       destino.ie_situacao = 'A',
                       destino.nm_usuario = p_usuario,
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (
                nr_sequencia,
                cd_estabelecimento,
                nr_seq_classificacao,
                nr_seq_grupo_auditor,
                ie_papel,
                ie_situacao,
                nm_usuario,
                dt_criacao,
                dt_atualizacao
            )
            VALUES (
                interface_grupo_auditor_config_seq.NEXTVAL,
                p_estabelecimento,
                p_classificacao,
                p_grupo,
                v_papel,
                'A',
                p_usuario,
                SYSDATE,
                SYSDATE
            );

        SELECT nr_sequencia
          INTO p_sequencia
         FROM interface_grupo_auditor_config
         WHERE nr_seq_grupo_auditor = p_grupo
           AND cd_estabelecimento = p_estabelecimento;
    END salvar_papel;

    PROCEDURE inativar_papel(
        p_classificacao IN NUMBER,
        p_grupo         IN NUMBER,
        p_estabelecimento IN NUMBER,
        p_usuario       IN VARCHAR2
    ) IS
    BEGIN
        UPDATE interface_grupo_auditor_config
           SET ie_situacao = 'I',
               nm_usuario = p_usuario,
               dt_atualizacao = SYSDATE
         WHERE nr_seq_classificacao = p_classificacao
           AND nr_seq_grupo_auditor = p_grupo
           AND cd_estabelecimento = p_estabelecimento
           AND ie_situacao = 'A';

        IF SQL%ROWCOUNT <> 1 THEN
            RAISE_APPLICATION_ERROR(-20015, 'Configuração ativa do grupo não encontrada.');
        END IF;
    END inativar_papel;

    PROCEDURE excluir_papel(
        p_classificacao IN NUMBER,
        p_grupo         IN NUMBER,
        p_estabelecimento IN NUMBER
    ) IS
    BEGIN
        DELETE FROM interface_grupo_auditor_config
         WHERE nr_seq_classificacao = p_classificacao
           AND nr_seq_grupo_auditor = p_grupo
           AND cd_estabelecimento = p_estabelecimento;

        IF SQL%ROWCOUNT <> 1 THEN
            RAISE_APPLICATION_ERROR(-20016, 'Configuração do grupo não encontrada.');
        END IF;
    END excluir_papel;
END interface_cadastro_grupo_auditor_pck;
/
