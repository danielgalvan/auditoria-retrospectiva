CREATE TABLE interface_preferencia_auditoria (
    nr_sequencia             NUMBER(10)      NOT NULL,
    ie_contexto              CHAR(1)         DEFAULT 'A' NOT NULL,
    ie_tipo_preferencia      CHAR(1)         NOT NULL,
    ie_tipo_escopo           CHAR(1)         NOT NULL,
    ds_chave_escopo          VARCHAR2(100)   NOT NULL,
    ds_preferencia           CLOB            NOT NULL,
    nm_usuario_criacao       VARCHAR2(100)   NOT NULL,
    nm_usuario_atualizacao   VARCHAR2(100)   NOT NULL,
    dt_criacao               DATE            DEFAULT SYSDATE NOT NULL,
    dt_atualizacao           DATE            DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_interface_preferencia_auditoria
        PRIMARY KEY (nr_sequencia),
    CONSTRAINT uk_interface_pref_aud_escopo
        UNIQUE (ie_contexto, ie_tipo_preferencia, ie_tipo_escopo, ds_chave_escopo),
    CONSTRAINT ck_interface_pref_aud_contexto
        CHECK (ie_contexto IN ('A', 'B', 'C')),
    CONSTRAINT ck_interface_pref_aud_tipo
        CHECK (ie_tipo_preferencia IN ('L', 'O')),
    CONSTRAINT ck_interface_pref_aud_escopo
        CHECK (ie_tipo_escopo IN ('U', 'P', 'A')),
    CONSTRAINT ck_interface_pref_aud_chave
        CHECK (LENGTH(TRIM(ds_chave_escopo)) > 0),
    CONSTRAINT ck_interface_pref_aud_area
        CHECK (ie_tipo_escopo <> 'A' OR ds_chave_escopo IN ('G', 'E', 'M')),
    CONSTRAINT ck_interface_pref_aud_json
        CHECK (ds_preferencia IS JSON)
);

COMMENT ON TABLE interface_preferencia_auditoria IS
    'Preferências da interface por contexto, sem alteração de tabelas do core.';
COMMENT ON COLUMN interface_preferencia_auditoria.nr_sequencia IS
    'Identificador da configuração de preferência.';
COMMENT ON COLUMN interface_preferencia_auditoria.ie_contexto IS
    'A = listagem de auditorias; B = itens faturados; C = detalhes da conta.';
COMMENT ON COLUMN interface_preferencia_auditoria.ie_tipo_preferencia IS
    'L = layout das colunas; O = critérios de ordenação múltipla.';
COMMENT ON COLUMN interface_preferencia_auditoria.ie_tipo_escopo IS
    'U = usuário; P = perfil Tasy; A = área/papel associado ao perfil.';
COMMENT ON COLUMN interface_preferencia_auditoria.ds_chave_escopo IS
    'Chave do escopo: usuário autenticado, código do perfil Tasy ou papel G/E/M.';
COMMENT ON COLUMN interface_preferencia_auditoria.ds_preferencia IS
    'Documento JSON com a configuração de layout ou de ordenação.';
COMMENT ON COLUMN interface_preferencia_auditoria.nm_usuario_criacao IS
    'Usuário autenticado que criou inicialmente a configuração.';
COMMENT ON COLUMN interface_preferencia_auditoria.nm_usuario_atualizacao IS
    'Usuário autenticado que salvou a configuração por último.';
COMMENT ON COLUMN interface_preferencia_auditoria.dt_criacao IS
    'Data de criação da configuração.';
COMMENT ON COLUMN interface_preferencia_auditoria.dt_atualizacao IS
    'Data do último salvamento da configuração.';

CREATE SEQUENCE interface_preferencia_auditoria_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;
