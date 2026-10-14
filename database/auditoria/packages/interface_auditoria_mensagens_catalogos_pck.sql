/* Consultas aos catálogos de destinatários usados pelas mensagens internas. */
CREATE OR REPLACE PACKAGE interface_auditoria_mensagens_catalogos_pck AS
    PROCEDURE pesquisar_auditores_mensagem (termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_tipos_auditor_mensagem (c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_ufs_conselho_mensagem (c1 OUT SYS_REFCURSOR);
END interface_auditoria_mensagens_catalogos_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_mensagens_catalogos_pck AS
    PROCEDURE pesquisar_auditores_mensagem (termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT value, label, council_number, council_uf
              FROM (
                    SELECT DISTINCT
                           a.cd_pessoa_fisica value,
                           SUBSTR(obter_nome_pf(a.cd_pessoa_fisica), 1, 60) label,
                           SUBSTR(obter_dados_medico(a.cd_pessoa_fisica, 'CRM'), 1, 255) council_number,
                           SUBSTR(obter_dados_medico(a.cd_pessoa_fisica, 'UFCRM'), 1, 255) council_uf
                      FROM pessoa_fisica a
                      JOIN medico b ON b.cd_pessoa_fisica = a.cd_pessoa_fisica
                     WHERE b.ie_situacao = 'A'
                       AND b.ie_corpo_clinico <> 'X'
                       AND b.ie_corpo_assist <> 'X'
                       AND (TO_CHAR(a.cd_pessoa_fisica) = TRIM(termo_p)
                            OR UPPER(elimina_acentuacao(obter_nome_pf(a.cd_pessoa_fisica)))
                               LIKE '%' || UPPER(elimina_acentuacao(TRIM(termo_p))) || '%')
                     ORDER BY label
                   )
             WHERE ROWNUM <= 15;
    END pesquisar_auditores_mensagem;

    PROCEDURE obter_tipos_auditor_mensagem (c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT vl_dominio, SUBSTR(ds_valor_dominio, 1, 255)
              FROM valor_dominio
             WHERE cd_dominio = 18108
               AND ie_situacao = 'A'
             ORDER BY ds_valor_dominio;
    END obter_tipos_auditor_mensagem;

    PROCEDURE obter_ufs_conselho_mensagem (c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT vl_dominio, SUBSTR(obter_valor_dominio(cd_dominio, vl_dominio), 1, 254)
              FROM valor_dominio
             WHERE cd_dominio = 50
               AND obter_se_apresenta_dominio(50, vl_dominio) = 'S'
             ORDER BY vl_dominio;
    END obter_ufs_conselho_mensagem;
END interface_auditoria_mensagens_catalogos_pck;
/
