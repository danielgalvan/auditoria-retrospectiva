CREATE TABLE interface_mensagem_interna_aud (
    nr_sequencia             NUMBER(10)    NOT NULL,
    nr_seq_analise           NUMBER(10)    NOT NULL,
    nr_seq_mensagem_substituta NUMBER(10),
    ds_mensagem              VARCHAR2(4000) NOT NULL,
    ie_liberada              CHAR(1)       DEFAULT 'N' NOT NULL,
    nm_usuario               VARCHAR2(100) NOT NULL,
    dt_atualizacao           DATE          NOT NULL,
    nm_usuario_nrec          VARCHAR2(100) NOT NULL,
    dt_atualizacao_nrec      DATE          NOT NULL,
    ds_timezone              VARCHAR2(100) DEFAULT 'America/Sao_Paulo' NOT NULL,
    CONSTRAINT pk_interface_mensagem_interna_aud PRIMARY KEY (nr_sequencia),
    CONSTRAINT ck_interface_mensagem_int_liberada CHECK (ie_liberada IN ('S', 'N', 'C', 'T')),
    CONSTRAINT fk_interface_mensagem_int_sub FOREIGN KEY (nr_seq_mensagem_substituta)
        REFERENCES interface_mensagem_interna_aud (nr_sequencia)
);

CREATE SEQUENCE interface_mensagem_interna_aud_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE;

CREATE INDEX ix_interface_mensagem_int_aud_analise
    ON interface_mensagem_interna_aud (nr_seq_analise, ie_liberada);
