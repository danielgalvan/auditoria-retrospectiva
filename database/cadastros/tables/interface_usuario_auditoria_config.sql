CREATE TABLE interface_usuario_auditoria_config (
    nm_usuario              VARCHAR2(100) NOT NULL,
    ie_papel                 CHAR(1)       NOT NULL,
    nm_usuario_atualizacao   VARCHAR2(100) NOT NULL,
    dt_criacao               DATE          DEFAULT SYSDATE NOT NULL,
    dt_atualizacao            DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_usuario_aud_config PRIMARY KEY (nm_usuario),
    CONSTRAINT ck_int_usuario_aud_config_user
        CHECK (nm_usuario = UPPER(TRIM(nm_usuario))),
    CONSTRAINT ck_int_usuario_aud_config_role
        CHECK (ie_papel IN ('G', 'E', 'M', 'V')),
    CONSTRAINT ck_int_usuario_aud_config_updated_by
        CHECK (nm_usuario_atualizacao = UPPER(TRIM(nm_usuario_atualizacao)))
);

COMMENT ON TABLE interface_usuario_auditoria_config IS
    'Papéis de auditoria configurados por usuário elegível para a interface.';
COMMENT ON COLUMN interface_usuario_auditoria_config.nm_usuario IS
    'Usuário Tasy ativo, associado a perfil que libera a função HTML5 1284.';
COMMENT ON COLUMN interface_usuario_auditoria_config.ie_papel IS
    'G = Gestão; E = Enfermagem; M = Médica; V = Visualização somente leitura.';
