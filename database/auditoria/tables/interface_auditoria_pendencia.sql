/* Pendências criadas pelos auditores para itens de uma análise. */
CREATE TABLE interface_auditoria_pendencia (
    nr_seq_pendencia          NUMBER(12)       NOT NULL,
    nr_seq_analise            NUMBER(10)       NOT NULL,
    nr_seq_conta              NUMBER(15)       NOT NULL,
    nr_seq_conta_proc         NUMBER(15),
    nr_seq_conta_mat          NUMBER(15),
    nr_seq_proc_partic        NUMBER(15),
    ds_titulo                 VARCHAR2(200 CHAR) NOT NULL,
    ds_texto                  VARCHAR2(4000 CHAR) NOT NULL,
    ie_resolvida              CHAR(1)          DEFAULT 'N' NOT NULL,
    nm_usuario_criacao        VARCHAR2(30)     NOT NULL,
    dt_criacao                TIMESTAMP        DEFAULT SYSTIMESTAMP NOT NULL,
    nm_usuario_atualizacao    VARCHAR2(30),
    dt_atualizacao            TIMESTAMP,
    nm_usuario_resolucao      VARCHAR2(30),
    dt_resolucao              TIMESTAMP,
    CONSTRAINT pk_interface_aud_pendencia PRIMARY KEY (nr_seq_pendencia),
    CONSTRAINT ck_interface_aud_pendencia_item CHECK (
        (nr_seq_conta_proc IS NOT NULL AND nr_seq_conta_mat IS NULL)
        OR (nr_seq_conta_proc IS NULL AND nr_seq_conta_mat IS NOT NULL)
    ),
    CONSTRAINT ck_interface_aud_pendencia_part CHECK (
        nr_seq_proc_partic IS NULL OR nr_seq_conta_proc IS NOT NULL
    ),
    CONSTRAINT ck_interface_aud_pendencia_res CHECK (ie_resolvida IN ('S', 'N'))
);

CREATE SEQUENCE interface_auditoria_pendencia_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE;

CREATE INDEX ix_interface_aud_pendencia_analise
    ON interface_auditoria_pendencia (nr_seq_analise, ie_resolvida, dt_criacao);

CREATE INDEX ix_interface_aud_pendencia_item
    ON interface_auditoria_pendencia (
        nr_seq_analise,
        nr_seq_conta,
        nr_seq_conta_proc,
        nr_seq_conta_mat,
        nr_seq_proc_partic
    );

COMMENT ON TABLE interface_auditoria_pendencia IS
    'Pendências de auditoria registradas pela interface para itens faturados.';
COMMENT ON COLUMN interface_auditoria_pendencia.ie_resolvida IS
    'S = resolvida; N = pendente. Pendências resolvidas permanecem visíveis.';
