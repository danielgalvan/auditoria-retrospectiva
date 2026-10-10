/* Fornece o contexto Tasy necessário para iniciar uma sessão da aplicação. */
/* Resolve perfil inicial, estabelecimento padrão e respectivas descrições de apresentação. */
CREATE OR REPLACE PACKAGE interface_auditoria_usuario_pck AS
    /* Configura NLS e contexto WHEB para a sessão autenticada do Tasy. */
    PROCEDURE INICIALIZAR_CONTEXTO(
        usuario_p IN VARCHAR2,
        estabelecimento_p IN NUMBER,
        perfil_p IN NUMBER DEFAULT NULL
    );
    /* Obtém o código do perfil inicial configurado para o usuário. */
    PROCEDURE PERFIL_INICIAL(usuario_p IN VARCHAR2, perfil_p OUT NUMBER);
    /* Obtém o estabelecimento padrão do usuário. */
    PROCEDURE ESTABELECIMENTO(usuario_p IN VARCHAR2, estabelecimento_p OUT NUMBER);
    /* Obtém o nome de exibição do estabelecimento. */
    PROCEDURE NOME_ESTABELECIMENTO(estabelecimento_p IN NUMBER, nome_p OUT VARCHAR2);
    /* Obtém o nome de exibição do perfil inicial. */
    PROCEDURE NOME_PERFIL(usuario_p IN VARCHAR2, nome_p OUT VARCHAR2);
END interface_auditoria_usuario_pck;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_usuario_pck AS
    /* Define idioma/formato numérico e os dados WHEB do usuário na sessão. */
    PROCEDURE INICIALIZAR_CONTEXTO(
        usuario_p IN VARCHAR2,
        estabelecimento_p IN NUMBER,
        perfil_p IN NUMBER
    ) IS
        perfil NUMBER;
    BEGIN
        DBMS_SESSION.SET_NLS(
            'NLS_DATE_FORMAT', CHR(39) || 'DD/MM/RR' || CHR(39)
        );
        DBMS_SESSION.SET_NLS(
            'NLS_DATE_LANGUAGE', CHR(39) || 'BRAZILIAN PORTUGUESE' || CHR(39)
        );
        DBMS_SESSION.SET_NLS(
            'NLS_NUMERIC_CHARACTERS', CHR(39) || ',.' || CHR(39)
        );

        IF perfil_p IS NULL THEN
            PERFIL_INICIAL(usuario_p, perfil);
        ELSE
            perfil := perfil_p;
        END IF;
        WHEB_USUARIO_PCK.SET_NM_USUARIO(usuario_p);
        WHEB_USUARIO_PCK.SET_CD_ESTABELECIMENTO(estabelecimento_p);
        WHEB_USUARIO_PCK.SET_CD_PERFIL(perfil);
    END INICIALIZAR_CONTEXTO;

    /* Resolve o perfil inicial configurado ou associado ao usuário. */
    PROCEDURE PERFIL_INICIAL(usuario_p IN VARCHAR2, perfil_p OUT NUMBER) IS
    BEGIN
        SELECT NVL(
                   cd_perfil_inicial,
                   (
                       SELECT cd_perfil
                         FROM usuario_perfil
                        WHERE nm_usuario = u.nm_usuario
                        ORDER BY obter_desc_perfil(cd_perfil), cd_perfil
                        FETCH FIRST 1 ROW ONLY
                   )
               )
          INTO perfil_p
          FROM usuario u
         WHERE u.nm_usuario = usuario_p;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            perfil_p := NULL;
    END PERFIL_INICIAL;

    /* Obtém o estabelecimento padrão configurado para o usuário. */
    PROCEDURE ESTABELECIMENTO(usuario_p IN VARCHAR2, estabelecimento_p OUT NUMBER) IS
    BEGIN
        SELECT cd_estabelecimento
          INTO estabelecimento_p
          FROM usuario
         WHERE nm_usuario = usuario_p;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            estabelecimento_p := NULL;
    END ESTABELECIMENTO;

    /* Obtém o nome de exibição do estabelecimento informado. */
    PROCEDURE NOME_ESTABELECIMENTO(estabelecimento_p IN NUMBER, nome_p OUT VARCHAR2) IS
    BEGIN
        SELECT nm_fantasia_estab
          INTO nome_p
          FROM estabelecimento
         WHERE cd_estabelecimento = estabelecimento_p;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            nome_p := NULL;
    END NOME_ESTABELECIMENTO;

    /* Obtém a descrição do perfil inicial configurado para o usuário. */
    PROCEDURE NOME_PERFIL(usuario_p IN VARCHAR2, nome_p OUT VARCHAR2) IS
    BEGIN
        SELECT obter_desc_perfil(
                   NVL(
                       u.cd_perfil_inicial,
                       (
                           SELECT cd_perfil
                             FROM usuario_perfil
                            WHERE nm_usuario = u.nm_usuario
                            ORDER BY obter_desc_perfil(cd_perfil), cd_perfil
                            FETCH FIRST 1 ROW ONLY
                       )
                   )
               )
          INTO nome_p
          FROM usuario u
         WHERE u.nm_usuario = usuario_p;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            nome_p := NULL;
    END NOME_PERFIL;
END interface_auditoria_usuario_pck;
/
