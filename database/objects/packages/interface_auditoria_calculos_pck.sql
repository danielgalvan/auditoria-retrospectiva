/* Funções de apoio às regras de negócio da auditoria. */
/* Informa se o usuário pertence ao grupo e se o grupo possui classificação técnica. */
CREATE OR REPLACE PACKAGE interface_auditoria_calculos_pck AS
    FUNCTION usuario_pertence_grupo (
        nr_seq_grupo_p IN NUMBER,
        nm_usuario_p   IN VARCHAR2
    ) RETURN VARCHAR2;

    FUNCTION grupo_e_tecnico (
        nr_seq_grupo_p IN NUMBER
    ) RETURN VARCHAR2;
END interface_auditoria_calculos_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_calculos_pck AS
    FUNCTION usuario_pertence_grupo (
        nr_seq_grupo_p IN NUMBER,
        nm_usuario_p   IN VARCHAR2
    ) RETURN VARCHAR2 IS
        v_pertence VARCHAR2(1);
    BEGIN
        SELECT CASE WHEN EXISTS (
            SELECT 1
              FROM pls_membro_grupo_aud membro
             WHERE membro.nr_seq_grupo = nr_seq_grupo_p
               AND membro.ie_situacao = 'A'
               AND (
                   UPPER(membro.nm_usuario_exec) = UPPER(nm_usuario_p)
                   OR UPPER(membro.nm_usuario) = UPPER(nm_usuario_p)
                   OR EXISTS (
                       SELECT 1
                         FROM pessoa_usuarios_v usuario
                        WHERE usuario.cd_pessoa_fisica = membro.cd_pessoa_fisica
                          AND UPPER(usuario.nm_usuario) = UPPER(nm_usuario_p)
                   )
               )
        ) THEN 'S' ELSE 'N' END
          INTO v_pertence
          FROM dual;
        RETURN v_pertence;
    END usuario_pertence_grupo;

    FUNCTION grupo_e_tecnico (
        nr_seq_grupo_p IN NUMBER
    ) RETURN VARCHAR2 IS
        v_tecnico VARCHAR2(1);
    BEGIN
        SELECT CASE WHEN EXISTS (
            SELECT 1
              FROM pls_grupo_auditor
             WHERE nr_sequencia = nr_seq_grupo_p
               AND nr_seq_classificacao = 10
        ) THEN 'S' ELSE 'N' END
          INTO v_tecnico
          FROM dual;
        RETURN v_tecnico;
    END grupo_e_tecnico;
END interface_auditoria_calculos_pck;
/
