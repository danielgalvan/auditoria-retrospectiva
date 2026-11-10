/* Estado compartilhado e resultado dos lotes de decisão dos itens faturados. */
CREATE TABLE interface_auditoria_lote_decisao (
    nr_id_operacao             VARCHAR2(36 CHAR) NOT NULL,
    nm_conexao                 VARCHAR2(30 CHAR) NOT NULL,
    nr_seq_analise              NUMBER(12)        NOT NULL,
    nr_id_transacao             NUMBER(12)        NOT NULL,
    nr_id_transacao_final       NUMBER(12),
    nm_usuario                  VARCHAR2(30 CHAR) NOT NULL,
    ie_operacao                 VARCHAR2(20 CHAR) NOT NULL,
    ie_finalidade               VARCHAR2(30 CHAR) DEFAULT 'selected_items' NOT NULL,
    ds_detalhes_json            CLOB,
    ie_status                   VARCHAR2(12 CHAR) NOT NULL,
    qt_processado               NUMBER(5) DEFAULT 0 NOT NULL,
    qt_total                    NUMBER(5) NOT NULL,
    qt_sucesso                  NUMBER(5) DEFAULT 0 NOT NULL,
    qt_falha                    NUMBER(5) DEFAULT 0 NOT NULL,
    ds_resultado_json           CLOB,
    ds_erro                     VARCHAR2(1000 CHAR),
    dt_criacao                  TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    dt_atualizacao              TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    dt_finalizacao              TIMESTAMP,
    CONSTRAINT pk_interface_aud_lote_dec PRIMARY KEY (nr_id_operacao),
    CONSTRAINT ck_interface_aud_lote_dec_oper CHECK (
        ie_operacao IN ('gloss', 'undo_gloss', 'release', 'undo_release')
    ),
    CONSTRAINT ck_interface_aud_lote_dec_status CHECK (
        ie_status IN ('queued', 'running', 'completed', 'failed')
    ),
    CONSTRAINT ck_interface_aud_lote_dec_qtd CHECK (
        qt_total > 0 AND qt_processado >= 0 AND qt_sucesso >= 0 AND qt_falha >= 0
    )
);

/* A chave funcional serializa operações da mesma análise entre workers. */
CREATE UNIQUE INDEX ux_interface_aud_lote_dec_ativo
    ON interface_auditoria_lote_decisao (
        CASE WHEN ie_status IN ('queued', 'running') THEN nm_conexao END,
        CASE WHEN ie_status IN ('queued', 'running') THEN nr_seq_analise END
    );

CREATE INDEX ix_interface_aud_lote_dec_usuario
    ON interface_auditoria_lote_decisao (
        nm_conexao,
        nm_usuario,
        dt_criacao
    );

COMMENT ON TABLE interface_auditoria_lote_decisao IS
    'Estado compartilhado dos lotes de decisão dos itens da interface de auditoria.';
COMMENT ON COLUMN interface_auditoria_lote_decisao.ds_resultado_json IS
    'Resumo de duração e das primeiras falhas públicas do lote.';
