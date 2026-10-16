CREATE TABLE interface_rel_intercambio (
    nr_sequencia         NUMBER(10)   NOT NULL,
    nr_seq_analise       NUMBER(10)   NOT NULL,
    nr_seq_conta         NUMBER(10),
    nr_seq_rel_aud_int   NUMBER(10),
    ie_conta_parcial     CHAR(1)      DEFAULT 'N' NOT NULL,
    dt_periodo_inicio    DATE,
    dt_periodo_fim       DATE,
    nm_beneficiario      VARCHAR2(255),
    nr_requisicao        VARCHAR2(50),
    cd_beneficiario      VARCHAR2(30),
    dt_internacao        DATE,
    dt_alta              DATE,
    ds_idade             VARCHAR2(30),
    ie_situacao          CHAR(1)      DEFAULT 'S' NOT NULL,
    nm_usuario           VARCHAR2(100) NOT NULL,
    dt_criacao           DATE         DEFAULT SYSDATE NOT NULL,
    dt_atualizacao       DATE         DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_rel_intercambio
        PRIMARY KEY (nr_sequencia),

    CONSTRAINT uk_int_rel_int_an_cta
        UNIQUE (nr_seq_analise, nr_seq_conta),

    CONSTRAINT ck_int_rel_intercambio_situacao
        CHECK (ie_situacao IN ('R', 'S'))
);

COMMENT ON TABLE interface_rel_intercambio IS
    'Vínculo do relatório de intercâmbio da aplicação com uma análise Tasy.';
COMMENT ON COLUMN interface_rel_intercambio.nr_seq_conta IS
    'Referência legada; nula nos relatórios vinculados somente à análise.';
COMMENT ON COLUMN interface_rel_intercambio.nr_seq_rel_aud_int IS
    'Referência lógica para W_PLS_ANALISE_REL_AUD_INT.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_rel_intercambio.ie_conta_parcial IS
    'S = Conta parcial; N = Conta integral.';
COMMENT ON COLUMN interface_rel_intercambio.ie_situacao IS
    'R = Rascunho; S = Salvo.';

CREATE SEQUENCE interface_rel_intercambio_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;


CREATE TABLE interface_rel_intercambio_proc (
    nr_sequencia         NUMBER(10)   NOT NULL,
    nr_seq_relatorio     NUMBER(10)   NOT NULL,
    nr_seq_rel_aud_proc  NUMBER(10)   NOT NULL,
    nm_usuario           VARCHAR2(100) NOT NULL,
    dt_criacao           DATE         DEFAULT SYSDATE NOT NULL,
    dt_atualizacao       DATE         DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_rel_intercambio_proc
        PRIMARY KEY (nr_sequencia),

    CONSTRAINT fk_int_rel_int_proc_rel
        FOREIGN KEY (nr_seq_relatorio)
        REFERENCES interface_rel_intercambio (nr_sequencia)
        ON DELETE CASCADE,

    CONSTRAINT uk_int_rel_int_proc_rel
        UNIQUE (nr_seq_relatorio, nr_seq_rel_aud_proc)
);

COMMENT ON TABLE interface_rel_intercambio_proc IS
    'Vínculo dos procedimentos Tasy com o relatório de intercâmbio da aplicação.';
COMMENT ON COLUMN interface_rel_intercambio_proc.nr_seq_rel_aud_proc IS
    'Referência lógica para W_PLS_ANALISE_REL_AUD_PROC.NR_SEQUENCIA.';

CREATE INDEX ix_int_rel_int_proc_rel
    ON interface_rel_intercambio_proc (nr_seq_relatorio);

CREATE UNIQUE INDEX ux_int_rel_int_analise_nul
    ON interface_rel_intercambio (
        CASE WHEN nr_seq_conta IS NULL THEN nr_seq_analise END
    );

CREATE SEQUENCE int_rel_intercambio_proc_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;
