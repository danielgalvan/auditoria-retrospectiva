/* Guarda decisões da auditoria antecipada sem atualizar tabelas de autorização do Tasy. */
CREATE TABLE interface_aud_guia_decisao (
    nr_seq_analise          NUMBER(10)      NOT NULL,
    nr_seq_guia             NUMBER(15)      NOT NULL,
    nr_seq_segurado         NUMBER(15)      NOT NULL,
    ie_fluxo                VARCHAR2(1)     DEFAULT 'A' NOT NULL,
    nr_seq_analise_origem   NUMBER(10),
    ie_finalizada           VARCHAR2(1)     DEFAULT 'N' NOT NULL,
    nm_usuario              VARCHAR2(30)    NOT NULL,
    dt_atualizacao          DATE            DEFAULT SYSDATE NOT NULL,
    nm_usuario_finalizacao  VARCHAR2(30),
    dt_finalizacao          DATE,
    CONSTRAINT pk_interface_aud_guia_decisao
        PRIMARY KEY (nr_seq_analise, nr_seq_guia, ie_fluxo),
    CONSTRAINT ck_interface_aud_guia_fluxo
        CHECK (ie_fluxo IN ('A', 'C')),
    CONSTRAINT ck_interface_aud_guia_final
        CHECK (ie_finalizada IN ('S', 'N'))
);

CREATE INDEX ix_interface_aud_guia_origem
    ON interface_aud_guia_decisao (nr_seq_guia, ie_fluxo, ie_finalizada, dt_finalizacao);
/

/* Quantidades e justificativa são únicas por item; glosas ficam em tabela filha. */
CREATE TABLE interface_aud_guia_item (
    nr_seq_analise      NUMBER(10)      NOT NULL,
    nr_seq_guia         NUMBER(15)      NOT NULL,
    nr_seq_item         NUMBER(15)      NOT NULL,
    ie_fluxo            VARCHAR2(1)     NOT NULL,
    ie_tipo_item        VARCHAR2(1)     NOT NULL,
    qt_solicitada       NUMBER(15,4)    NOT NULL,
    qt_autorizada       NUMBER(15,4)    NOT NULL,
    qt_negada           NUMBER(15,4)    NOT NULL,
    ds_justificativa    VARCHAR2(4000)  NOT NULL,
    nm_usuario          VARCHAR2(30)    NOT NULL,
    dt_atualizacao      DATE            DEFAULT SYSDATE NOT NULL,
    CONSTRAINT pk_interface_aud_guia_item
        PRIMARY KEY (nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item),
    CONSTRAINT fk_interface_aud_guia_item
        FOREIGN KEY (nr_seq_analise, nr_seq_guia, ie_fluxo)
        REFERENCES interface_aud_guia_decisao (nr_seq_analise, nr_seq_guia, ie_fluxo)
        ON DELETE CASCADE,
    CONSTRAINT ck_iag_item_fluxo
        CHECK (ie_fluxo IN ('A', 'C')),
    CONSTRAINT ck_iag_item_tipo
        CHECK (ie_tipo_item IN ('P', 'M')),
    CONSTRAINT ck_interface_aud_guia_item_qtd
        CHECK (qt_solicitada >= 0 AND qt_autorizada >= 0 AND qt_negada >= 0
           AND qt_autorizada + qt_negada = qt_solicitada)
);
/

CREATE TABLE interface_aud_guia_glosa (
    nr_seq_analise       NUMBER(10)      NOT NULL,
    nr_seq_guia          NUMBER(15)      NOT NULL,
    nr_seq_item          NUMBER(15)      NOT NULL,
    ie_fluxo             VARCHAR2(1)     NOT NULL,
    ie_tipo_item         VARCHAR2(1)     NOT NULL,
    nr_seq_motivo_tiss   NUMBER(15)      NOT NULL,
    cd_motivo_tiss       VARCHAR2(20)    NOT NULL,
    ds_motivo_tiss       VARCHAR2(1000)  NOT NULL,
    nm_usuario           VARCHAR2(30)    NOT NULL,
    dt_atualizacao       DATE            DEFAULT SYSDATE NOT NULL,
    CONSTRAINT pk_interface_aud_guia_glosa
        PRIMARY KEY (nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item, nr_seq_motivo_tiss),
    CONSTRAINT fk_interface_aud_guia_glosa
        FOREIGN KEY (nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item)
        REFERENCES interface_aud_guia_item (nr_seq_analise, nr_seq_guia, nr_seq_item, ie_fluxo, ie_tipo_item)
        ON DELETE CASCADE,
    CONSTRAINT ck_iag_glosa_fluxo
        CHECK (ie_fluxo IN ('A', 'C')),
    CONSTRAINT ck_interface_aud_guia_glosa_tipo
        CHECK (ie_tipo_item IN ('P', 'M'))
);
/
