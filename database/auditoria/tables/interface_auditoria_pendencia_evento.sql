/* Histórico imutável de criação, edição, resolução, reabertura e exclusão. */
CREATE TABLE interface_auditoria_pendencia_evento (
    nr_seq_evento          NUMBER(12)         NOT NULL,
    nr_seq_pendencia       NUMBER(12)         NOT NULL,
    nr_seq_analise         NUMBER(10)         NOT NULL,
    ie_evento              VARCHAR2(12)       NOT NULL,
    nm_usuario             VARCHAR2(30)       NOT NULL,
    dt_evento              TIMESTAMP          DEFAULT SYSTIMESTAMP NOT NULL,
    ds_titulo              VARCHAR2(200 CHAR),
    ds_texto               VARCHAR2(4000 CHAR),
    CONSTRAINT pk_interface_aud_pend_evento PRIMARY KEY (nr_seq_evento),
    CONSTRAINT ck_interface_aud_pend_evento CHECK (
        ie_evento IN ('CRIADA', 'EDITADA', 'RESOLVIDA', 'REABERTA', 'EXCLUIDA')
    )
);

CREATE SEQUENCE interface_auditoria_pendencia_evento_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE;

CREATE INDEX ix_interface_aud_pend_evento_item
    ON interface_auditoria_pendencia_evento (nr_seq_analise, nr_seq_pendencia, dt_evento);

COMMENT ON TABLE interface_auditoria_pendencia_evento IS
    'Rastreabilidade das alterações feitas nas pendências de auditoria.';
