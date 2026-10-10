/* Guarda a conferência dos itens da análise sem alterar tabelas temporárias do Tasy. */
CREATE TABLE interface_auditoria_item_check (
    nr_seq_analise       NUMBER(10)      NOT NULL,
    nr_id_transacao      NUMBER(15)      NOT NULL,
    ie_tipo_item         VARCHAR2(1)     NOT NULL,
    nr_seq_item_origem   NUMBER(15)      NOT NULL,
    ie_conferido         VARCHAR2(1)     DEFAULT 'N' NOT NULL,
    nm_usuario           VARCHAR2(30)    NOT NULL,
    dt_atualizacao       DATE            DEFAULT SYSDATE NOT NULL,
    CONSTRAINT pk_auditoria_item_check
        PRIMARY KEY (nr_seq_analise, nr_id_transacao, ie_tipo_item, nr_seq_item_origem),
    CONSTRAINT ck_aud_item_check_tipo
        CHECK (ie_tipo_item IN ('P', 'M')),
    CONSTRAINT ck_aud_item_check_flag
        CHECK (ie_conferido IN ('S', 'N'))
);
/
