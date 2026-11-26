/* Armazena a decisão da ficha de Segunda Consulta sem executar liberação ou glosa no Tasy. */
CREATE TABLE interface_aud_seg_cons_decisao (
    nr_seq_analise   NUMBER(10)       NOT NULL,
    nr_seq_guia      NUMBER(15)       NOT NULL,
    ie_decisao       VARCHAR2(1)      NOT NULL,
    ds_complemento   VARCHAR2(4000 CHAR),
    nm_usuario       VARCHAR2(30)     NOT NULL,
    dt_criacao       DATE             DEFAULT SYSDATE NOT NULL,
    dt_atualizacao   DATE             DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_i_aud_seg_cons_dec
        PRIMARY KEY (nr_seq_analise, nr_seq_guia),
    CONSTRAINT ck_i_aud_seg_cons_dec
        CHECK (ie_decisao IN ('L', 'G'))
);
