CREATE OR REPLACE PACKAGE interface_aud_autor_estado_pck AS
    PROCEDURE FINALIZAR_ANALISE(p_nr_seq_analise IN NUMBER, p_nm_usuario IN VARCHAR2);

    PROCEDURE REABRIR_ANALISE(p_nr_seq_analise IN NUMBER);
END interface_aud_autor_estado_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_aud_autor_estado_pck AS
    PROCEDURE FINALIZAR_ANALISE(p_nr_seq_analise IN NUMBER, p_nm_usuario IN VARCHAR2) IS
    BEGIN
        UPDATE interface_aud_guia_decisao decisao
           SET decisao.ie_finalizada = 'S',
               decisao.nm_usuario_finalizacao = SUBSTR(p_nm_usuario, 1, 30),
               decisao.dt_finalizacao = SYSDATE,
               decisao.dt_atualizacao = SYSDATE
         WHERE decisao.nr_seq_analise = p_nr_seq_analise
           AND decisao.ie_fluxo = 'A'
           AND decisao.ie_finalizada = 'N'
           AND EXISTS (
               SELECT 1
                 FROM interface_aud_guia_item item
                WHERE item.nr_seq_analise = decisao.nr_seq_analise
                  AND item.nr_seq_guia = decisao.nr_seq_guia
                  AND item.ie_fluxo = 'A'
           );
    END FINALIZAR_ANALISE;

    PROCEDURE REABRIR_ANALISE(p_nr_seq_analise IN NUMBER) IS
    BEGIN
        UPDATE interface_aud_guia_decisao
           SET ie_finalizada = 'N',
               dt_atualizacao = SYSDATE
         WHERE nr_seq_analise = p_nr_seq_analise
           AND ie_fluxo = 'A';
    END REABRIR_ANALISE;
END interface_aud_autor_estado_pck;
/
