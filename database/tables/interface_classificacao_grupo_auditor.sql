CREATE TABLE interface_classificacao_grupo_auditor (
    nr_sequencia             NUMBER(10)   NOT NULL,
    cd_estabelecimento       NUMBER(10)   NOT NULL,
    nr_seq_classificacao     NUMBER(10)   NOT NULL,
    ie_situacao              CHAR(1)      DEFAULT 'A' NOT NULL,
    nm_usuario               VARCHAR2(100) NOT NULL,
    dt_criacao               DATE         DEFAULT SYSDATE NOT NULL,
    dt_atualizacao           DATE         DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_classif_grupo_auditor
        PRIMARY KEY (nr_sequencia),
    CONSTRAINT uk_int_classif_grupo_auditor
        UNIQUE (cd_estabelecimento, nr_seq_classificacao),
    CONSTRAINT ck_int_classif_grupo_situacao
        CHECK (ie_situacao IN ('A', 'I'))
);

COMMENT ON TABLE interface_classificacao_grupo_auditor IS
    'Classificações de grupos de auditoria habilitadas na aplicação.';
COMMENT ON COLUMN interface_classificacao_grupo_auditor.nr_seq_classificacao IS
    'Referência lógica para PLS_CLASSIF_GRUPO_AUDITOR.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_classificacao_grupo_auditor.cd_estabelecimento IS
    'Referência lógica para o estabelecimento da classificação no Tasy.';
COMMENT ON COLUMN interface_classificacao_grupo_auditor.ie_situacao IS
    'A = Ativa; I = Inativa.';

CREATE SEQUENCE interface_classif_grupo_auditor_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

CREATE INDEX ix_int_classif_grupo_situacao
    ON interface_classificacao_grupo_auditor (cd_estabelecimento, ie_situacao);
