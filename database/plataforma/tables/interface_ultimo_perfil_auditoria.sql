CREATE TABLE interface_ultimo_perfil_auditoria (
    nm_usuario      VARCHAR2(100) NOT NULL,
    cd_perfil       NUMBER(10)    NOT NULL,
    dt_atualizacao  DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_ultimo_perfil_auditoria
        PRIMARY KEY (nm_usuario),
    CONSTRAINT ck_int_ultimo_perfil_codigo
        CHECK (cd_perfil > 0)
);

COMMENT ON TABLE interface_ultimo_perfil_auditoria IS
    'Último perfil de auditoria selecionado pelo usuário na aplicação.';
COMMENT ON COLUMN interface_ultimo_perfil_auditoria.nm_usuario IS
    'Usuário Tasy dono da preferência local da aplicação; não altera o perfil inicial do Tasy.';
COMMENT ON COLUMN interface_ultimo_perfil_auditoria.cd_perfil IS
    'Último perfil selecionado, revalidado contra os acessos atuais do usuário ao restaurar a sessão.';
