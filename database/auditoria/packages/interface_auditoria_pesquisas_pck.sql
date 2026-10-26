/* Pesquisas de prestadores, beneficiários e grupos. */
CREATE OR REPLACE PACKAGE interface_auditoria_pesquisas_pck AS
    PROCEDURE pesquisar_prestadores (estabelecimento_p IN NUMBER, nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);

    PROCEDURE pesquisar_beneficiarios (nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_grupos_responsaveis (estabelecimento_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_grupos_encaminhamento (estabelecimento_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, c1 OUT SYS_REFCURSOR);
END interface_auditoria_pesquisas_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_pesquisas_pck AS

    PROCEDURE pesquisar_prestadores (estabelecimento_p IN NUMBER, nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT prestador.cd_prestador, a.nm_prestador
          FROM pls_prestador_pf_pj_v a
          JOIN pls_prestador prestador
            ON prestador.nr_sequencia = a.nr_sequencia
         WHERE a.cd_estabelecimento = estabelecimento_p
           AND UPPER(elimina_acentuacao(a.nm_prestador)) LIKE
               UPPER('%' || elimina_acentuacao(TRIM(nome_p)) || '%')
           AND a.ie_tipo_relacao <> 'F'
           AND a.ie_situacao = 'A'
           AND (a.dt_exclusao IS NULL OR a.dt_exclusao > SYSDATE)
         ORDER BY CASE
                      WHEN UPPER(elimina_acentuacao(a.nm_prestador)) LIKE
                           UPPER(elimina_acentuacao(TRIM(nome_p)) || '%') THEN 0
                      ELSE 1
                  END,
                  a.nm_prestador,
                  prestador.cd_prestador
         FETCH FIRST 10 ROWS ONLY;
    END;

    PROCEDURE pesquisar_beneficiarios (nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR SELECT (SELECT MAX(carteira.cd_usuario_plano) KEEP (DENSE_RANK FIRST ORDER BY carteira.ie_situacao, carteira.dt_inicio_vigencia DESC, carteira.nr_sequencia DESC) FROM pls_segurado_carteira carteira WHERE carteira.nr_seq_segurado=a.nr_sequencia), SUBSTR(obter_nome_pf(c.cd_pessoa_fisica),1,60) FROM pessoa_fisica c JOIN pls_segurado a ON a.cd_pessoa_fisica=c.cd_pessoa_fisica WHERE UPPER(c.nm_pessoa_pesquisa) LIKE UPPER('%'||elimina_acentuacao(TRIM(nome_p))||'%') ORDER BY CASE WHEN UPPER(c.nm_pessoa_pesquisa) LIKE UPPER(elimina_acentuacao(TRIM(nome_p))||'%') THEN 0 ELSE 1 END,SUBSTR(obter_nome_pf(c.cd_pessoa_fisica),1,60),a.nr_sequencia FETCH FIRST 10 ROWS ONLY;
    END;

    PROCEDURE obter_grupos_responsaveis (estabelecimento_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT grupo.nr_sequencia,
               grupo.nm_grupo_auditor,
               configuracao.ie_papel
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
           AND configuracao.ie_situacao = 'A'
         WHERE grupo.ie_situacao = 'A'
           AND grupo.cd_estabelecimento = estabelecimento_p
         ORDER BY grupo.nm_grupo_auditor, grupo.nr_sequencia;
    END;

    /* Carrega a lista de destino da janela Enviar para outro grupo. */
    PROCEDURE obter_grupos_encaminhamento (estabelecimento_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT a.nr_sequencia, a.nm_grupo_auditor
          FROM pls_grupo_auditor a
         WHERE ((a.ie_externo = 'A')
                OR (a.ie_externo IS NULL OR a.ie_externo = 'A')
                OR ((a.ie_externo IS NULL OR a.ie_externo IN ('N', 'S')) AND 'A' = 'A'))
           AND a.cd_estabelecimento = estabelecimento_p
           AND (NVL(a.nr_seq_classificacao, 0) = 0
                OR EXISTS (
                    SELECT 1
                      FROM pls_classif_grupo_auditor x
                     WHERE x.nr_sequencia = a.nr_seq_classificacao
                       AND NVL(x.ie_encaminhar_grupo, 'S') = 'S'))
           AND a.ie_situacao = 'A'
           AND a.ie_tipo_grupo IN ('A', 'AC')
           AND (a.ie_tipo = 'A' OR a.ie_tipo IS NULL OR 'A' = 'A')
           AND a.nr_sequencia <> nr_seq_grupo_atual_p
         ORDER BY a.nm_grupo_auditor;
    END;

END interface_auditoria_pesquisas_pck;
/
