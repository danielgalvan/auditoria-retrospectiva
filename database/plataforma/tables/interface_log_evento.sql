/* Eventos de acesso, alteração e operação da interface, persistidos no Oracle. */
CREATE TABLE interface_log_evento (
    nr_sequencia          NUMBER(12) NOT NULL,
    dt_ocorrencia         TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    id_operacao           VARCHAR2(36) NOT NULL,
    ie_categoria          VARCHAR2(20) NOT NULL,
    ds_acao               VARCHAR2(60) NOT NULL,
    ie_resultado          VARCHAR2(12) NOT NULL,
    nm_usuario            VARCHAR2(100),
    cd_perfil             NUMBER(10),
    cd_estabelecimento    NUMBER(10),
    ds_ambiente            VARCHAR2(40),
    ie_origem              VARCHAR2(20) NOT NULL,
    ie_tipo_recurso        VARCHAR2(40),
    ds_id_recurso          VARCHAR2(128),
    ie_metodo_http         VARCHAR2(10),
    ds_endpoint            VARCHAR2(200),
    cd_status_http         NUMBER(3),
    nr_duracao_ms          NUMBER(12, 3),
    nr_resultados          NUMBER(10),
    ds_codigo_erro         VARCHAR2(100),
    ds_etapa_erro          VARCHAR2(80),
    ds_resumo_erro         VARCHAR2(1000),
    ds_detalhe             CLOB,
    CONSTRAINT pk_interface_log_evento PRIMARY KEY (nr_sequencia),
    CONSTRAINT ck_iflog_categoria CHECK (
        ie_categoria IN ('ACCESS', 'CHANGE', 'INTEGRATION', 'ERROR', 'PERFORMANCE')
    ),
    CONSTRAINT ck_iflog_resultado CHECK (
        ie_resultado IN ('STARTED', 'SUCCEEDED', 'FAILED', 'PARTIAL', 'DENIED')
    ),
    CONSTRAINT ck_iflog_origem CHECK (
        ie_origem IN ('FRONTEND', 'BACKEND', 'ORACLE', 'TASY', 'STORAGE')
    ),
    CONSTRAINT ck_iflog_duracao CHECK (nr_duracao_ms IS NULL OR nr_duracao_ms >= 0),
    CONSTRAINT ck_iflog_resultados CHECK (nr_resultados IS NULL OR nr_resultados >= 0),
    CONSTRAINT ck_iflog_http_status CHECK (
        cd_status_http IS NULL OR cd_status_http BETWEEN 100 AND 599
    )
);

CREATE SEQUENCE interface_log_evento_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE;

CREATE INDEX ix_iflog_data_cat ON interface_log_evento (dt_ocorrencia, ie_categoria);
CREATE INDEX ix_iflog_usuario_data ON interface_log_evento (nm_usuario, dt_ocorrencia);
CREATE INDEX ix_iflog_operacao ON interface_log_evento (id_operacao, nr_sequencia);
CREATE INDEX ix_iflog_recurso ON interface_log_evento (
    ie_tipo_recurso, ds_id_recurso, dt_ocorrencia
);
