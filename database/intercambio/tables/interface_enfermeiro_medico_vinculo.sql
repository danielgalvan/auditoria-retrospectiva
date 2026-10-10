/* Vínculo configurável entre cada enfermeiro da equipe e seu médico par. */
CREATE TABLE interface_enfermeiro_medico_vinculo (
    nr_seq_enfermeiro NUMBER(10)    NOT NULL,
    nr_seq_medico     NUMBER(10),
    ie_ativo          CHAR(1)       DEFAULT 'N' NOT NULL,
    nm_usuario        VARCHAR2(100) NOT NULL,
    dt_atualizacao    DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_interface_enf_med_vinculo
        PRIMARY KEY (nr_seq_enfermeiro),
    CONSTRAINT ck_int_enf_med_vinculo_ativo
        CHECK (ie_ativo IN ('S', 'N')),
    CONSTRAINT ck_int_enf_med_vinculo_medico
        CHECK (ie_ativo = 'N' OR nr_seq_medico IS NOT NULL),
    CONSTRAINT ck_int_enf_med_vinculo_usuario
        CHECK (LENGTH(TRIM(nm_usuario)) > 0 AND nm_usuario = UPPER(TRIM(nm_usuario)))
);

COMMENT ON TABLE interface_enfermeiro_medico_vinculo IS
    'Vínculo da equipe de enfermagem com o médico par, sem alteração de tabelas do core do Tasy.';
COMMENT ON COLUMN interface_enfermeiro_medico_vinculo.nr_seq_enfermeiro IS
    'Referência lógica para PLS_MEMBRO_GRUPO_AUD.NR_SEQUENCIA do enfermeiro.';
COMMENT ON COLUMN interface_enfermeiro_medico_vinculo.nr_seq_medico IS
    'Referência lógica para PLS_MEMBRO_GRUPO_AUD.NR_SEQUENCIA do médico escolhido.';
COMMENT ON COLUMN interface_enfermeiro_medico_vinculo.ie_ativo IS
    'S = vínculo habilitado; N = vínculo desabilitado.';
COMMENT ON COLUMN interface_enfermeiro_medico_vinculo.nm_usuario IS
    'Usuário autenticado que efetuou a última alteração.';
COMMENT ON COLUMN interface_enfermeiro_medico_vinculo.dt_atualizacao IS
    'Data da última alteração do vínculo.';
