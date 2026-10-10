CREATE TABLE interface_motivo_auditoria_config (
    nr_sequencia          NUMBER(10)     NOT NULL,
    cd_estabelecimento    NUMBER(10)     NOT NULL,
    ie_tipo_motivo        CHAR(1)        NOT NULL,
    nr_seq_motivo_tasy    NUMBER(10)     NOT NULL,
    ie_ativo              CHAR(1)        DEFAULT 'N' NOT NULL,
    ie_obriga_parecer     CHAR(1)        DEFAULT 'N' NOT NULL,
    nm_usuario            VARCHAR2(100)  NOT NULL,
    dt_criacao            DATE           DEFAULT SYSDATE NOT NULL,
    dt_atualizacao        DATE           DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_motivo_auditoria_config
        PRIMARY KEY (nr_sequencia),
    CONSTRAINT uk_int_motivo_auditoria_config
        UNIQUE (cd_estabelecimento, ie_tipo_motivo, nr_seq_motivo_tasy),
    CONSTRAINT ck_int_motivo_auditoria_tipo
        CHECK (ie_tipo_motivo IN ('N', 'S')),
    CONSTRAINT ck_int_motivo_auditoria_ativo
        CHECK (ie_ativo IN ('S', 'N')),
    CONSTRAINT ck_int_motivo_auditoria_parecer
        CHECK (ie_obriga_parecer IN ('S', 'N'))
);

COMMENT ON TABLE interface_motivo_auditoria_config IS
    'Configuração dos motivos de glosa e liberação mantida pela interface, sem alterar o cadastro mestre do Tasy.';
COMMENT ON COLUMN interface_motivo_auditoria_config.ie_tipo_motivo IS
    'N = glosa; S = liberação.';
COMMENT ON COLUMN interface_motivo_auditoria_config.nr_seq_motivo_tasy IS
    'Referência lógica para PLS_MOT_LIB_ANALISE_CONTA.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_motivo_auditoria_config.ie_ativo IS
    'S = disponível na interface; N = inativo. Motivos sem configuração são tratados como inativos.';
COMMENT ON COLUMN interface_motivo_auditoria_config.ie_obriga_parecer IS
    'S = exige parecer na ação de glosa/liberação; N = parecer opcional.';

CREATE SEQUENCE interface_motivo_auditoria_config_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

CREATE INDEX ix_int_mot_auditoria_ativo
    ON interface_motivo_auditoria_config (cd_estabelecimento, ie_tipo_motivo, ie_ativo);
