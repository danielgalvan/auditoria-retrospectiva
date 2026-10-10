CREATE TABLE interface_mensagem_interna_grupo_dest_aud (
    nr_seq_mensagem        NUMBER(10)    NOT NULL,
    nr_seq_grupo           NUMBER(10)    NOT NULL,
    dt_envio               DATE          NOT NULL,
    dt_confirmacao_leitura DATE,
    nm_usuario_leitura     VARCHAR2(100),
    CONSTRAINT pk_interface_mensagem_grupo_dest
        PRIMARY KEY (nr_seq_mensagem, nr_seq_grupo),
    CONSTRAINT fk_interface_mensagem_grupo_dest
        FOREIGN KEY (nr_seq_mensagem)
        REFERENCES interface_mensagem_interna_aud (nr_sequencia)
);

CREATE INDEX ix_interface_mensagem_grupo_dest_grupo
    ON interface_mensagem_interna_grupo_dest_aud
       (nr_seq_grupo, nr_seq_mensagem);
