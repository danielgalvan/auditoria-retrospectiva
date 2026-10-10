CREATE TABLE interface_metrica_endpoint (
    nr_sequencia       NUMBER(10)       NOT NULL,
    dt_registro        TIMESTAMP        DEFAULT SYSTIMESTAMP NOT NULL,
    ds_endpoint        VARCHAR2(120)    NOT NULL,
    ie_metodo          VARCHAR2(10)     NOT NULL,
    ie_resultado       CHAR(1)          NOT NULL,
    nr_duracao_ms      NUMBER(12, 3)    NOT NULL,
    nr_resultados      NUMBER(10),
    ds_erro            VARCHAR2(255),
    id_operacao        VARCHAR2(36),
    CONSTRAINT pk_interface_metrica_endpoint PRIMARY KEY (nr_sequencia),
    CONSTRAINT ck_interface_metrica_resultado CHECK (ie_resultado IN ('S', 'E'))
);

CREATE SEQUENCE interface_metrica_endpoint_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE;

CREATE INDEX ix_interface_metrica_endpoint_data
    ON interface_metrica_endpoint (dt_registro, ds_endpoint);

CREATE INDEX ix_interface_metrica_operacao
    ON interface_metrica_endpoint (id_operacao);
