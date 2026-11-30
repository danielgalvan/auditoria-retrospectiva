/* Progresso compartilhado dos lotes próprios da Segunda Consulta. */
CREATE TABLE interface_aud_seg_cons_lote (
    nr_id_operacao          VARCHAR2(36 CHAR) NOT NULL,
    nm_conexao              VARCHAR2(30 CHAR) NOT NULL,
    cd_estabelecimento      NUMBER(5)         NOT NULL,
    nm_usuario              VARCHAR2(30 CHAR) NOT NULL,
    nr_seq_analise          NUMBER(12)        NOT NULL,
    ie_decisao              VARCHAR2(1 CHAR)  NOT NULL,
    ie_escopo               VARCHAR2(1 CHAR)  NOT NULL,
    ie_status               VARCHAR2(12 CHAR) NOT NULL,
    qt_guias_total          NUMBER(5) DEFAULT 0 NOT NULL,
    qt_guias_processadas    NUMBER(5) DEFAULT 0 NOT NULL,
    qt_guias_sucesso        NUMBER(5) DEFAULT 0 NOT NULL,
    qt_itens_processados    NUMBER(8) DEFAULT 0 NOT NULL,
    ds_resultado_json       CLOB,
    ds_erro                 VARCHAR2(1000 CHAR),
    dt_criacao              TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    dt_atualizacao          TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    dt_finalizacao          TIMESTAMP,
    CONSTRAINT pk_i_aud_seg_cons_lote
        PRIMARY KEY (nr_id_operacao, nr_seq_analise),
    CONSTRAINT ck_i_aud_seg_cons_lote_dec
        CHECK (ie_decisao IN ('G', 'L')),
    CONSTRAINT ck_i_aud_seg_cons_lote_esc
        CHECK (ie_escopo IN ('S', 'N')),
    CONSTRAINT ck_i_aud_seg_cons_lote_st
        CHECK (ie_status IN ('queued', 'running', 'completed', 'failed', 'skipped')),
    CONSTRAINT ck_i_aud_seg_cons_lote_qt
        CHECK (
            qt_guias_total >= 0
            AND qt_guias_processadas >= 0
            AND qt_guias_processadas <= qt_guias_total
            AND qt_guias_sucesso >= 0
            AND qt_guias_sucesso <= qt_guias_processadas
            AND qt_itens_processados >= 0
        )
);

/* Impede duas decisões simultâneas para a mesma análise, entre instâncias. */
CREATE UNIQUE INDEX ux_i_aud_seg_cons_lote_ativo
    ON interface_aud_seg_cons_lote (
        CASE WHEN ie_status IN ('queued', 'running') THEN nm_conexao END,
        CASE WHEN ie_status IN ('queued', 'running') THEN nr_seq_analise END
    );

CREATE INDEX ix_i_aud_seg_cons_lote_user
    ON interface_aud_seg_cons_lote (
        nr_id_operacao,
        nm_conexao,
        nm_usuario,
        cd_estabelecimento
    );

COMMENT ON TABLE interface_aud_seg_cons_lote IS
    'Acompanhamento independente dos lotes de decisão da Segunda Consulta.';
COMMENT ON COLUMN interface_aud_seg_cons_lote.ds_resultado_json IS
    'Resultado por análise, incluindo falhas identificadas por guia.';
