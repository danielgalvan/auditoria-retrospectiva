/* Regras de acesso às áreas de auditoria e aos grupos configurados. */
CREATE OR REPLACE PACKAGE interface_auditoria_acesso_pck AS
    FUNCTION pode_acessar_auditoria(
        p_cd_estabelecimento IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_ie_papel_sessao IN VARCHAR2
    ) RETURN CHAR;

    FUNCTION pode_acessar_segunda_consulta(
        p_cd_estabelecimento IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_ie_papel_sessao IN VARCHAR2
    ) RETURN CHAR;

    FUNCTION auditor_ativo_grupo_seg_consulta(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_grupo IN NUMBER,
        p_nm_usuario IN VARCHAR2
    ) RETURN CHAR;

    FUNCTION papel_pode_editar(
        p_ie_papel_sessao IN VARCHAR2
    ) RETURN CHAR;

    FUNCTION validar_edicao_seg_consulta(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_grupo IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_ie_papel_sessao IN VARCHAR2,
        p_ie_modo_acesso IN VARCHAR2,
        p_ie_status_analise IN VARCHAR2,
        p_ie_finalizada IN VARCHAR2,
        p_ie_motivo_bloqueio IN VARCHAR2
    ) RETURN VARCHAR2;
END interface_auditoria_acesso_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_acesso_pck AS
    FUNCTION possui_papel_em_grupo(
        p_cd_estabelecimento IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_ie_papel IN VARCHAR2
    ) RETURN CHAR IS
        v_quantidade NUMBER;
    BEGIN
        IF p_cd_estabelecimento IS NULL OR p_cd_estabelecimento <= 0
           OR TRIM(p_nm_usuario) IS NULL THEN
            RETURN 'N';
        END IF;

        SELECT COUNT(*)
          INTO v_quantidade
          FROM pls_grupo_auditor grupo
          JOIN pls_classif_grupo_auditor classificacao_core
            ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
           AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao_core.ie_situacao = 'A'
          JOIN interface_classificacao_grupo_auditor classificacao
            ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
           AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao.ie_situacao = 'A'
          JOIN interface_grupo_auditor_config configuracao
            ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
           AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
           AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
           AND configuracao.ie_situacao = 'A'
           AND configuracao.ie_papel = p_ie_papel
          JOIN pls_membro_grupo_aud membro
            ON membro.nr_seq_grupo = grupo.nr_sequencia
           AND membro.ie_situacao = 'A'
         WHERE grupo.cd_estabelecimento = p_cd_estabelecimento
           AND grupo.ie_situacao = 'A'
           AND UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(TRIM(p_nm_usuario));

        RETURN CASE WHEN v_quantidade > 0 THEN 'S' ELSE 'N' END;
    END possui_papel_em_grupo;

    FUNCTION pode_acessar_auditoria(
        p_cd_estabelecimento IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_ie_papel_sessao IN VARCHAR2
    ) RETURN CHAR IS
    BEGIN
        IF UPPER(TRIM(p_ie_papel_sessao)) = 'G' THEN
            RETURN 'S';
        END IF;
        IF UPPER(TRIM(p_ie_papel_sessao)) NOT IN ('E', 'M', 'V') THEN
            RETURN 'N';
        END IF;
        IF possui_papel_em_grupo(p_cd_estabelecimento, p_nm_usuario, 'G') = 'S'
           OR possui_papel_em_grupo(p_cd_estabelecimento, p_nm_usuario, 'E') = 'S'
           OR possui_papel_em_grupo(p_cd_estabelecimento, p_nm_usuario, 'M') = 'S'
           OR possui_papel_em_grupo(p_cd_estabelecimento, p_nm_usuario, 'V') = 'S' THEN
            RETURN 'S';
        END IF;
        RETURN 'N';
    END pode_acessar_auditoria;

    FUNCTION pode_acessar_segunda_consulta(
        p_cd_estabelecimento IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_ie_papel_sessao IN VARCHAR2
    ) RETURN CHAR IS
    BEGIN
        IF UPPER(TRIM(p_ie_papel_sessao)) = 'G' THEN
            RETURN 'S';
        END IF;
        IF UPPER(TRIM(p_ie_papel_sessao)) IN ('E', 'M', 'V') THEN
            RETURN possui_papel_em_grupo(p_cd_estabelecimento, p_nm_usuario, 'S');
        END IF;
        RETURN 'N';
    END pode_acessar_segunda_consulta;

    FUNCTION auditor_ativo_grupo_seg_consulta(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_grupo IN NUMBER,
        p_nm_usuario IN VARCHAR2
    ) RETURN CHAR IS
        v_quantidade NUMBER;
    BEGIN
        IF p_nr_seq_analise IS NULL OR p_nr_seq_grupo IS NULL
           OR TRIM(p_nm_usuario) IS NULL THEN
            RETURN 'N';
        END IF;

        SELECT COUNT(*)
          INTO v_quantidade
          FROM pls_analise_conta analise
          JOIN pls_grupo_auditor grupo
            ON grupo.nr_sequencia = p_nr_seq_grupo
           AND grupo.cd_estabelecimento = analise.cd_estabelecimento
           AND grupo.ie_situacao = 'A'
           AND (
                analise.nr_seq_grupo_auditor = grupo.nr_sequencia
                OR EXISTS (
                    SELECT 1
                      FROM pls_auditoria_conta_grupo vinculo
                     WHERE vinculo.nr_seq_analise = analise.nr_sequencia
                       AND vinculo.nr_seq_grupo = grupo.nr_sequencia
                       AND vinculo.dt_liberacao IS NULL
                )
           )
          JOIN pls_classif_grupo_auditor classificacao_core
            ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
           AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao_core.ie_situacao = 'A'
          JOIN interface_classificacao_grupo_auditor classificacao
            ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
           AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao.ie_situacao = 'A'
          JOIN interface_grupo_auditor_config configuracao
            ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
           AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
           AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
           AND configuracao.ie_situacao = 'A'
           AND configuracao.ie_papel = 'S'
          JOIN pls_membro_grupo_aud membro
            ON membro.nr_seq_grupo = grupo.nr_sequencia
           AND membro.ie_situacao = 'A'
         WHERE analise.nr_sequencia = p_nr_seq_analise
           AND UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(TRIM(p_nm_usuario));

        RETURN CASE WHEN v_quantidade > 0 THEN 'S' ELSE 'N' END;
    END auditor_ativo_grupo_seg_consulta;

    FUNCTION papel_pode_editar(
        p_ie_papel_sessao IN VARCHAR2
    ) RETURN CHAR IS
    BEGIN
        RETURN CASE
            WHEN UPPER(TRIM(p_ie_papel_sessao)) = 'V' THEN 'N'
            ELSE 'S'
        END;
    END papel_pode_editar;

    FUNCTION validar_edicao_seg_consulta(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_grupo IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_ie_papel_sessao IN VARCHAR2,
        p_ie_modo_acesso IN VARCHAR2,
        p_ie_status_analise IN VARCHAR2,
        p_ie_finalizada IN VARCHAR2,
        p_ie_motivo_bloqueio IN VARCHAR2
    ) RETURN VARCHAR2 IS
        v_status VARCHAR2(100) := UPPER(TRIM(p_ie_status_analise));
        v_motivo VARCHAR2(100) := UPPER(TRIM(p_ie_motivo_bloqueio));
    BEGIN
        IF v_status IS NULL THEN
            RETURN 'NOT_FOUND';
        END IF;
        IF UPPER(TRIM(p_ie_finalizada)) = 'S'
           OR v_status IN ('T', 'L', 'AUDITORIA_TECNICA_FINALIZADA',
                           'ETAPA_ANTERIOR_AUDITORIA_TECNICA') THEN
            RETURN 'FINALIZED';
        END IF;
        IF papel_pode_editar(p_ie_papel_sessao) = 'N' THEN
            RETURN 'VIEW_ROLE';
        END IF;
        IF UPPER(TRIM(p_ie_modo_acesso)) = 'V' THEN
            RETURN 'VIEW_MODE';
        END IF;
        IF NVL(v_motivo, ' ') NOT IN (
            ' ', 'USER_NOT_RESPONSIBLE', 'USER_NOT_IN_RESPONSIBLE_GROUP',
            'ANALYSIS_NOT_STARTED'
        ) THEN
            RETURN 'READ_ONLY';
        END IF;
        IF p_nr_seq_grupo IS NULL THEN
            RETURN 'GROUP_NOT_FOUND';
        END IF;
        IF auditor_ativo_grupo_seg_consulta(
            p_nr_seq_analise, p_nr_seq_grupo, p_nm_usuario
        ) <> 'S' THEN
            RETURN 'NO_GROUP_ACCESS';
        END IF;
        RETURN 'OK';
    END validar_edicao_seg_consulta;
END interface_auditoria_acesso_pck;
/
