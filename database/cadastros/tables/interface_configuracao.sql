CREATE TABLE interface_configuracao (
    cd_configuracao         VARCHAR2(100)  NOT NULL,
    vl_configuracao         VARCHAR2(4000) NOT NULL,
    nm_usuario_atualizacao  VARCHAR2(100)  NOT NULL,
    dt_atualizacao          DATE           DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_interface_configuracao
        PRIMARY KEY (cd_configuracao),
    CONSTRAINT ck_interface_configuracao_codigo
        CHECK (cd_configuracao = UPPER(TRIM(cd_configuracao))),
    CONSTRAINT ck_interface_configuracao_usuario
        CHECK (nm_usuario_atualizacao = UPPER(TRIM(nm_usuario_atualizacao)))
);

COMMENT ON TABLE interface_configuracao IS
    'Configurações globais da interface de auditoria, sem alteração de tabelas do core do Tasy.';
COMMENT ON COLUMN interface_configuracao.cd_configuracao IS
    'Código único da configuração global.';
COMMENT ON COLUMN interface_configuracao.vl_configuracao IS
    'Valor armazenado para a configuração.';
COMMENT ON COLUMN interface_configuracao.nm_usuario_atualizacao IS
    'Usuário que realizou a última alteração.';
COMMENT ON COLUMN interface_configuracao.dt_atualizacao IS
    'Data e hora da última alteração.';
