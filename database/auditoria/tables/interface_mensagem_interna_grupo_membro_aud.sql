CREATE TABLE interface_mensagem_interna_grupo_membro_aud (
    nr_seq_mensagem     NUMBER(10)    NOT NULL,
    nr_seq_grupo        NUMBER(10)    NOT NULL,
    nm_usuario_destino  VARCHAR2(100) NOT NULL,
    CONSTRAINT pk_interface_mensagem_grupo_membro
        PRIMARY KEY (nr_seq_mensagem, nr_seq_grupo, nm_usuario_destino),
    CONSTRAINT fk_interface_mensagem_grupo_membro
        FOREIGN KEY (nr_seq_mensagem, nr_seq_grupo)
        REFERENCES interface_mensagem_interna_grupo_dest_aud
            (nr_seq_mensagem, nr_seq_grupo)
);

CREATE INDEX ix_interface_mensagem_grupo_membro_user
    ON interface_mensagem_interna_grupo_membro_aud
       (UPPER(nm_usuario_destino), nr_seq_mensagem, nr_seq_grupo);
