/* Mantém as configurações da interface e o parecer padrão dos motivos do Tasy. */
CREATE OR REPLACE PACKAGE interface_cadastro_motivo_auditoria_pck AS
    PROCEDURE obter_catalogo(
        p_cd_estabelecimento IN NUMBER,
        p_ie_tipo_motivo     IN VARCHAR2,
        p_cursor             OUT SYS_REFCURSOR
    );

    PROCEDURE salvar_motivo(
        p_nr_seq_motivo_tasy IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_ie_tipo_motivo     IN VARCHAR2,
        p_ie_ativo           IN VARCHAR2,
        p_ie_obriga_parecer  IN VARCHAR2,
        p_ds_parecer         IN pls_mot_lib_analise_conta.ds_parecer%TYPE,
        p_ie_atualiza_parecer IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2
    );
END interface_cadastro_motivo_auditoria_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_motivo_auditoria_pck AS
    PROCEDURE validar_tipo_motivo(p_ie_tipo_motivo IN VARCHAR2) IS
    BEGIN
        IF UPPER(TRIM(p_ie_tipo_motivo)) IS NULL
           OR UPPER(TRIM(p_ie_tipo_motivo)) NOT IN ('N', 'S') THEN
            RAISE_APPLICATION_ERROR(-20010, 'Tipo de motivo inválido.');
        END IF;
    END validar_tipo_motivo;

    PROCEDURE validar_flag(p_valor IN VARCHAR2, p_nome IN VARCHAR2) IS
    BEGIN
        IF UPPER(TRIM(p_valor)) IS NULL
           OR UPPER(TRIM(p_valor)) NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20011, 'Informe um valor válido para ' || p_nome || '.');
        END IF;
    END validar_flag;

    PROCEDURE obter_catalogo(
        p_cd_estabelecimento IN NUMBER,
        p_ie_tipo_motivo     IN VARCHAR2,
        p_cursor             OUT SYS_REFCURSOR
    ) IS
        v_tipo_motivo VARCHAR2(1) := UPPER(TRIM(p_ie_tipo_motivo));
    BEGIN
        validar_tipo_motivo(v_tipo_motivo);

        OPEN p_cursor FOR
            SELECT motivo.nr_sequencia,
                   motivo.ds_motivo_liberacao,
                   motivo.ds_parecer,
                   configuracao.nr_sequencia,
                   NVL(configuracao.ie_ativo, 'N') ie_ativo,
                   NVL(configuracao.ie_obriga_parecer, 'N') ie_obriga_parecer,
                   configuracao.nm_usuario,
                   configuracao.dt_atualizacao
              FROM pls_mot_lib_analise_conta motivo
              LEFT JOIN interface_motivo_auditoria_config configuracao
                ON configuracao.cd_estabelecimento = motivo.cd_estabelecimento
               AND configuracao.ie_tipo_motivo = v_tipo_motivo
               AND configuracao.nr_seq_motivo_tasy = motivo.nr_sequencia
             WHERE motivo.ie_tipo_motivo = v_tipo_motivo
               AND motivo.cd_estabelecimento = p_cd_estabelecimento
               AND interface_auditoria_glosas_pck.motivo_elegivel(
                       motivo.ie_situacao,
                       motivo.ie_analise_conta_med,
                       motivo.ie_tipo_conta,
                       motivo.ie_pre_analise,
                       motivo.ie_reconsistencia,
                       motivo.ie_substitui_item,
                       motivo.ie_documento_fisico,
                       motivo.ie_glosa_manual,
                       motivo.ie_liberacao_especial,
                       NULL,
                       'C'
                   ) = 'S'
             ORDER BY motivo.ds_motivo_liberacao, motivo.nr_sequencia;
    END obter_catalogo;

    PROCEDURE salvar_motivo(
        p_nr_seq_motivo_tasy IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_ie_tipo_motivo     IN VARCHAR2,
        p_ie_ativo           IN VARCHAR2,
        p_ie_obriga_parecer  IN VARCHAR2,
        p_ds_parecer         IN pls_mot_lib_analise_conta.ds_parecer%TYPE,
        p_ie_atualiza_parecer IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2
    ) IS
        v_tipo_motivo VARCHAR2(1) := UPPER(TRIM(p_ie_tipo_motivo));
        v_ativo VARCHAR2(1) := UPPER(TRIM(p_ie_ativo));
        v_obriga_parecer VARCHAR2(1) := UPPER(TRIM(p_ie_obriga_parecer));
        v_atualiza_parecer VARCHAR2(1) := UPPER(TRIM(p_ie_atualiza_parecer));
        v_motivos NUMBER;
    BEGIN
        validar_tipo_motivo(v_tipo_motivo);
        validar_flag(v_ativo, 'situação');
        validar_flag(v_obriga_parecer, 'obrigatoriedade do parecer');

        IF p_nr_seq_motivo_tasy IS NULL OR p_nr_seq_motivo_tasy <= 0
           OR p_cd_estabelecimento IS NULL OR p_cd_estabelecimento <= 0
           OR TRIM(p_nm_usuario) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20012, 'Informe o motivo, estabelecimento e usuário.');
        END IF;

        IF v_atualiza_parecer IS NULL OR v_atualiza_parecer NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20013, 'Indicador de atualização do parecer inválido.');
        END IF;

        SELECT COUNT(*)
          INTO v_motivos
          FROM pls_mot_lib_analise_conta motivo
         WHERE motivo.nr_sequencia = p_nr_seq_motivo_tasy
           AND motivo.cd_estabelecimento = p_cd_estabelecimento
           AND motivo.ie_tipo_motivo = v_tipo_motivo
           AND interface_auditoria_glosas_pck.motivo_elegivel(
                   motivo.ie_situacao,
                   motivo.ie_analise_conta_med,
                   motivo.ie_tipo_conta,
                   motivo.ie_pre_analise,
                   motivo.ie_reconsistencia,
                   motivo.ie_substitui_item,
                   motivo.ie_documento_fisico,
                   motivo.ie_glosa_manual,
                   motivo.ie_liberacao_especial,
                   NULL,
                   'C'
               ) = 'S';

        IF v_motivos <> 1 THEN
            RAISE_APPLICATION_ERROR(-20014, 'Motivo ativo não encontrado no catálogo do Tasy.');
        END IF;

        IF v_atualiza_parecer = 'S' THEN
            UPDATE pls_mot_lib_analise_conta
               SET ds_parecer = p_ds_parecer
             WHERE nr_sequencia = p_nr_seq_motivo_tasy
               AND cd_estabelecimento = p_cd_estabelecimento
               AND ie_tipo_motivo = v_tipo_motivo
               AND ie_situacao = 'A';

            IF SQL%ROWCOUNT <> 1 THEN
                RAISE_APPLICATION_ERROR(-20014, 'Motivo ativo não encontrado no catálogo do Tasy.');
            END IF;
        END IF;

        MERGE INTO interface_motivo_auditoria_config destino
        USING (
            SELECT p_cd_estabelecimento cd_estabelecimento,
                   v_tipo_motivo ie_tipo_motivo,
                   p_nr_seq_motivo_tasy nr_seq_motivo_tasy
              FROM dual
        ) origem
           ON (destino.cd_estabelecimento = origem.cd_estabelecimento
           AND destino.ie_tipo_motivo = origem.ie_tipo_motivo
           AND destino.nr_seq_motivo_tasy = origem.nr_seq_motivo_tasy)
        WHEN MATCHED THEN
            UPDATE SET destino.ie_ativo = v_ativo,
                       destino.ie_obriga_parecer = v_obriga_parecer,
                       destino.nm_usuario = UPPER(TRIM(p_nm_usuario)),
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (
                nr_sequencia,
                cd_estabelecimento,
                ie_tipo_motivo,
                nr_seq_motivo_tasy,
                ie_ativo,
                ie_obriga_parecer,
                nm_usuario,
                dt_criacao,
                dt_atualizacao
            )
            VALUES (
                interface_motivo_auditoria_config_seq.NEXTVAL,
                p_cd_estabelecimento,
                v_tipo_motivo,
                p_nr_seq_motivo_tasy,
                v_ativo,
                v_obriga_parecer,
                UPPER(TRIM(p_nm_usuario)),
                SYSDATE,
                SYSDATE
            );
    END salvar_motivo;
END interface_cadastro_motivo_auditoria_pck;
/
