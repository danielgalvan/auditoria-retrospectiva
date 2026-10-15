CREATE TABLE interface_motivo_glosa_tiss_config (
    nr_seq_motivo_glosa NUMBER(10)    NOT NULL,
    ie_habilitado       CHAR(1)       DEFAULT 'N' NOT NULL,
    ie_obriga_parecer   CHAR(1)       DEFAULT 'N' NOT NULL,
    nm_usuario          VARCHAR2(100) NOT NULL,
    dt_atualizacao      DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_motivo_glosa_tiss_cfg
        PRIMARY KEY (nr_seq_motivo_glosa),
    CONSTRAINT ck_int_motivo_glosa_tiss_hab
        CHECK (ie_habilitado IN ('S', 'N')),
    CONSTRAINT ck_int_motivo_glosa_tiss_par
        CHECK (ie_obriga_parecer IN ('S', 'N'))
);

COMMENT ON TABLE interface_motivo_glosa_tiss_config IS
    'Habilitação dos motivos TISS para uso nas glosas da interface.';
COMMENT ON COLUMN interface_motivo_glosa_tiss_config.nr_seq_motivo_glosa IS
    'Referência lógica para TISS_MOTIVO_GLOSA.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_motivo_glosa_tiss_config.ie_habilitado IS
    'S = disponível na interface; N = não disponível. Motivos sem configuração são tratados como desabilitados.';
COMMENT ON COLUMN interface_motivo_glosa_tiss_config.ie_obriga_parecer IS
    'S = exige parecer ao aplicar a glosa; N = parecer opcional.';
COMMENT ON COLUMN interface_motivo_glosa_tiss_config.nm_usuario IS
    'Último usuário que alterou a configuração do motivo.';
COMMENT ON COLUMN interface_motivo_glosa_tiss_config.dt_atualizacao IS
    'Data da última alteração da configuração.';
