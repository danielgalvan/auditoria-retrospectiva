CREATE TABLE interface_cid_auditor_conta_analise (
    nr_sequencia       NUMBER(10)    NOT NULL,
    nr_seq_conta       NUMBER(10)    NOT NULL,
    nr_seq_analise     NUMBER(10)    NOT NULL,
    cd_cid             VARCHAR2(50)  NOT NULL,
    nm_usuario         VARCHAR2(100) NOT NULL,
    dt_criacao         DATE          DEFAULT SYSDATE NOT NULL,
    dt_atualizacao     DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_interface_cid_auditor_conta_analise
        PRIMARY KEY (nr_sequencia),

    CONSTRAINT uk_interface_cid_auditor_conta_analise
        UNIQUE (nr_seq_conta, nr_seq_analise, cd_cid)
);

CREATE SEQUENCE interface_cid_auditor_conta_analise_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;
