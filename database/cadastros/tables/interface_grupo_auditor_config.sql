CREATE TABLE interface_grupo_auditor_config (
    nr_sequencia             NUMBER(10)   NOT NULL,
    cd_estabelecimento       NUMBER(10)   NOT NULL,
    nr_seq_classificacao     NUMBER(10)   NOT NULL,
    nr_seq_grupo_auditor     NUMBER(10)   NOT NULL,
    ie_papel                 CHAR(1)      NOT NULL,
    ie_situacao              CHAR(1)      DEFAULT 'A' NOT NULL,
    nm_usuario               VARCHAR2(100) NOT NULL,
    dt_criacao               DATE         DEFAULT SYSDATE NOT NULL,
    dt_atualizacao           DATE         DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_grupo_auditor_config
        PRIMARY KEY (nr_sequencia),
    CONSTRAINT uk_int_grupo_auditor_config
        UNIQUE (cd_estabelecimento, nr_seq_grupo_auditor),
    CONSTRAINT fk_int_grupo_auditor_classif
        FOREIGN KEY (cd_estabelecimento, nr_seq_classificacao)
        REFERENCES interface_classificacao_grupo_auditor (cd_estabelecimento, nr_seq_classificacao),
    CONSTRAINT ck_int_grupo_auditor_papel
        CHECK (ie_papel IN ('G', 'E', 'M', 'S')),
    CONSTRAINT ck_int_grupo_auditor_situacao
        CHECK (ie_situacao IN ('A', 'I'))
);

COMMENT ON TABLE interface_grupo_auditor_config IS
    'Papel dos grupos de auditoria configurados para uso na aplicação.';
COMMENT ON COLUMN interface_grupo_auditor_config.nr_seq_classificacao IS
    'Referência lógica para PLS_CLASSIF_GRUPO_AUDITOR.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_grupo_auditor_config.cd_estabelecimento IS
    'Referência lógica para o estabelecimento do grupo no Tasy.';
COMMENT ON COLUMN interface_grupo_auditor_config.nr_seq_grupo_auditor IS
    'Referência lógica para PLS_GRUPO_AUDITOR.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_grupo_auditor_config.ie_papel IS
    'G = Gestão; E = Enfermagem; M = Médica; S = Análise de Segunda Consulta.';
COMMENT ON COLUMN interface_grupo_auditor_config.ie_situacao IS
    'A = Ativa; I = Inativa.';

CREATE SEQUENCE interface_grupo_auditor_config_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

CREATE INDEX ix_int_grupo_auditor_classif
    ON interface_grupo_auditor_config (cd_estabelecimento, nr_seq_classificacao, ie_situacao);
