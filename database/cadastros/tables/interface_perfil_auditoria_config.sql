CREATE TABLE interface_perfil_auditoria_config (
    cd_perfil       NUMBER(10)    NOT NULL,
    ds_perfil       VARCHAR2(255) NOT NULL,
    ie_papel        CHAR(1)       NOT NULL,
    ie_situacao     CHAR(1)       DEFAULT 'A' NOT NULL,
    nm_usuario      VARCHAR2(100) NOT NULL,
    dt_criacao      DATE          DEFAULT SYSDATE NOT NULL,
    dt_atualizacao  DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_perfil_auditoria_config
        PRIMARY KEY (cd_perfil),
    CONSTRAINT ck_int_perfil_auditoria_papel
        CHECK (ie_papel IN ('G', 'E', 'M')),
    CONSTRAINT ck_int_perfil_auditoria_situacao
        CHECK (ie_situacao IN ('A', 'I'))
);

COMMENT ON TABLE interface_perfil_auditoria_config IS
    'Papéis de perfis do Tasy configurados para uso na aplicação de auditoria.';
COMMENT ON COLUMN interface_perfil_auditoria_config.cd_perfil IS
    'Referência lógica para PERFIL.CD_PERFIL no Tasy; sem chave estrangeira para preservar a configuração se o perfil deixar o catálogo.';
COMMENT ON COLUMN interface_perfil_auditoria_config.ds_perfil IS
    'Descrição de referência do perfil no momento da configuração, para identificação caso deixe o catálogo elegível.';
COMMENT ON COLUMN interface_perfil_auditoria_config.ie_papel IS
    'G = Gestão; E = Enfermagem; M = Médica.';
COMMENT ON COLUMN interface_perfil_auditoria_config.ie_situacao IS
    'A = Ativa; I = Inativa na aplicação.';

CREATE INDEX ix_int_perfil_auditoria_papel
    ON interface_perfil_auditoria_config (ie_papel, ie_situacao);
