CREATE TABLE interface_criterio_auditoria_procedimento (
    nr_sequencia             NUMBER(10) NOT NULL,
    nr_seq_criterio          NUMBER(10) NOT NULL,
    ie_origem_proced         VARCHAR2(10) NOT NULL,
    cd_procedimento          VARCHAR2(30) NOT NULL,
    ds_procedimento          VARCHAR2(255 CHAR) NOT NULL,
    CONSTRAINT pk_int_criterio_aud_proc PRIMARY KEY (nr_sequencia),
    CONSTRAINT fk_int_criterio_aud_proc FOREIGN KEY (nr_seq_criterio)
        REFERENCES interface_criterio_auditoria (nr_sequencia) ON DELETE CASCADE,
    CONSTRAINT uk_int_criterio_aud_proc UNIQUE (nr_seq_criterio, ie_origem_proced, cd_procedimento)
);

CREATE SEQUENCE interface_criterio_auditoria_proc_seq
    START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

CREATE INDEX ix_int_criterio_aud_proc
    ON interface_criterio_auditoria_procedimento (ie_origem_proced, cd_procedimento);

COMMENT ON TABLE interface_criterio_auditoria_procedimento IS
    'Procedimentos Tasy selecionados como regra de um critério de auditoria.';
