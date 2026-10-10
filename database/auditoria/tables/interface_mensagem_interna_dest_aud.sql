CREATE TABLE interface_mensagem_interna_dest_aud (
    nr_seq_mensagem       NUMBER(10)     NOT NULL,
    nm_usuario_destino    VARCHAR2(100)  NOT NULL,
    dt_envio              DATE           NOT NULL,
    dt_confirmacao_leitura DATE,
    CONSTRAINT pk_interface_mensagem_int_dest
        PRIMARY KEY (nr_seq_mensagem, nm_usuario_destino),
    CONSTRAINT fk_interface_mensagem_int_dest
        FOREIGN KEY (nr_seq_mensagem)
        REFERENCES interface_mensagem_interna_aud (nr_sequencia)
);

CREATE INDEX ix_interface_mensagem_int_dest_user
    ON interface_mensagem_interna_dest_aud
       (UPPER(nm_usuario_destino), nr_seq_mensagem);

CREATE UNIQUE INDEX ux_interface_mensagem_int_dest
    ON interface_mensagem_interna_dest_aud
       (nr_seq_mensagem, UPPER(nm_usuario_destino));
