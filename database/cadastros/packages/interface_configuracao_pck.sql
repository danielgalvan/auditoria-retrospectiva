/* Consulta e atualiza configurações globais da interface. */
CREATE OR REPLACE PACKAGE interface_configuracao_pck AS
    PROCEDURE obter(p_cursor OUT SYS_REFCURSOR);
    PROCEDURE obter_grupos_receita(p_cursor OUT SYS_REFCURSOR);

    PROCEDURE salvar(
        p_cd_configuracao        IN VARCHAR2,
        p_vl_configuracao        IN VARCHAR2,
        p_nm_usuario_atualizacao IN VARCHAR2
    );
END interface_configuracao_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_configuracao_pck AS
    c_mostrar_valores_auditoria CONSTANT VARCHAR2(100) := 'MOSTRAR_VALORES_AUDITORIA';
    c_mostrar_troca_perfil CONSTANT VARCHAR2(100) := 'MOSTRAR_TROCA_PERFIL';
    c_quantidade_glosa_informada CONSTANT VARCHAR2(100) := 'QUANTIDADE_GLOSA_INFORMADA';
    c_motivo_padrao_liberacao_item CONSTANT VARCHAR2(100) := 'MOTIVO_PADRAO_LIBERACAO_ITEM';
    c_motivo_padrao_glosa_item CONSTANT VARCHAR2(100) := 'MOTIVO_PADRAO_GLOSA_ITEM';
    c_motivo_padrao_glosa_segunda_consulta CONSTANT VARCHAR2(100) := 'MOTIVO_PADRAO_GLOSA_SEGUNDA_CONSULTA';
    c_motivo_padrao_liberacao_segunda_consulta CONSTANT VARCHAR2(100) := 'MOTIVO_PADRAO_LIBERACAO_SEGUNDA_CONSULTA';
    c_grupo_receita_honorarios CONSTANT VARCHAR2(100) := 'GRUPO_RECEITA_HONORARIOS';

    PROCEDURE obter(p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT c_mostrar_valores_auditoria AS cd_configuracao,
                   NVL(
                       (SELECT vl_configuracao
                          FROM interface_configuracao
                         WHERE cd_configuracao = c_mostrar_valores_auditoria),
                       'S'
                   ) AS vl_configuracao
              FROM dual
            UNION ALL
            SELECT c_mostrar_troca_perfil AS cd_configuracao,
                   NVL(
                       (SELECT vl_configuracao
                          FROM interface_configuracao
                         WHERE cd_configuracao = c_mostrar_troca_perfil),
                       'S'
                   ) AS vl_configuracao
              FROM dual
            UNION ALL
            SELECT c_quantidade_glosa_informada AS cd_configuracao,
                   NVL(
                       (SELECT vl_configuracao
                          FROM interface_configuracao
                         WHERE cd_configuracao = c_quantidade_glosa_informada),
                       'LIBERADA'
                   ) AS vl_configuracao
              FROM dual
            UNION ALL
            SELECT c_motivo_padrao_liberacao_item AS cd_configuracao,
                   (SELECT vl_configuracao
                      FROM interface_configuracao
                     WHERE cd_configuracao = c_motivo_padrao_liberacao_item)
                       AS vl_configuracao
              FROM dual
            UNION ALL
            SELECT c_motivo_padrao_glosa_item AS cd_configuracao,
                   (SELECT vl_configuracao
                      FROM interface_configuracao
                     WHERE cd_configuracao = c_motivo_padrao_glosa_item)
                       AS vl_configuracao
              FROM dual
            UNION ALL
            SELECT c_motivo_padrao_glosa_segunda_consulta AS cd_configuracao,
                   (SELECT vl_configuracao
                      FROM interface_configuracao
                     WHERE cd_configuracao = c_motivo_padrao_glosa_segunda_consulta)
                       AS vl_configuracao
              FROM dual
            UNION ALL
            SELECT c_motivo_padrao_liberacao_segunda_consulta AS cd_configuracao,
                   (SELECT vl_configuracao
                      FROM interface_configuracao
                     WHERE cd_configuracao = c_motivo_padrao_liberacao_segunda_consulta)
                       AS vl_configuracao
              FROM dual
            UNION ALL
            SELECT c_grupo_receita_honorarios AS cd_configuracao,
                   (SELECT vl_configuracao
                      FROM interface_configuracao
                     WHERE cd_configuracao = c_grupo_receita_honorarios)
                       AS vl_configuracao
              FROM dual
            ORDER BY cd_configuracao;
    END obter;

    PROCEDURE obter_grupos_receita(p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT nr_sequencia,
                   ds_grupo_receita
              FROM grupo_receita
             WHERE ie_situacao = 'A'
             ORDER BY ds_grupo_receita,
                      nr_sequencia;
    END obter_grupos_receita;

    PROCEDURE salvar(
        p_cd_configuracao        IN VARCHAR2,
        p_vl_configuracao        IN VARCHAR2,
        p_nm_usuario_atualizacao IN VARCHAR2
    ) IS
        v_codigo  VARCHAR2(100) := UPPER(TRIM(p_cd_configuracao));
        v_valor   VARCHAR2(4000) := UPPER(TRIM(p_vl_configuracao));
        v_usuario VARCHAR2(100) := UPPER(TRIM(p_nm_usuario_atualizacao));
        v_grupos_receita NUMBER;
    BEGIN
        IF v_codigo IS NULL OR v_codigo NOT IN (
            c_mostrar_valores_auditoria,
            c_mostrar_troca_perfil,
            c_quantidade_glosa_informada,
            c_motivo_padrao_liberacao_item,
            c_motivo_padrao_glosa_item,
            c_motivo_padrao_glosa_segunda_consulta,
            c_motivo_padrao_liberacao_segunda_consulta,
            c_grupo_receita_honorarios
        ) THEN
            RAISE_APPLICATION_ERROR(-20201, 'Configuração não permitida.');
        END IF;

        IF v_valor IS NULL OR (
            v_codigo = c_mostrar_valores_auditoria AND v_valor NOT IN ('S', 'N')
        ) OR (
            v_codigo = c_mostrar_troca_perfil AND v_valor NOT IN ('S', 'N')
        ) OR (
            v_codigo = c_quantidade_glosa_informada AND v_valor NOT IN ('GLOSADA', 'LIBERADA')
        ) OR (
            v_codigo IN (
                c_motivo_padrao_liberacao_item,
                c_motivo_padrao_glosa_item,
                c_motivo_padrao_glosa_segunda_consulta,
                c_motivo_padrao_liberacao_segunda_consulta
            ) AND
            (LENGTH(v_valor) > 10 OR NOT REGEXP_LIKE(v_valor, '^[0-9]+$') OR TO_NUMBER(v_valor) <= 0)
        ) OR (
            v_codigo = c_grupo_receita_honorarios AND
            (LENGTH(v_valor) > 15 OR NOT REGEXP_LIKE(v_valor, '^[0-9]+$') OR TO_NUMBER(v_valor) <= 0)
        ) THEN
            RAISE_APPLICATION_ERROR(-20202, 'Valor inválido para a configuração.');
        END IF;

        IF v_codigo = c_grupo_receita_honorarios THEN
            SELECT COUNT(1)
              INTO v_grupos_receita
              FROM grupo_receita
             WHERE nr_sequencia = TO_NUMBER(v_valor)
               AND ie_situacao = 'A';

            IF v_grupos_receita = 0 THEN
                RAISE_APPLICATION_ERROR(-20202, 'Grupo de receita inválido ou inativo.');
            END IF;
        END IF;

        IF v_usuario IS NULL OR LENGTHB(v_usuario) > 100 THEN
            RAISE_APPLICATION_ERROR(-20203, 'Usuário de atualização inválido.');
        END IF;

        MERGE INTO interface_configuracao destino
        USING (
            SELECT v_codigo AS cd_configuracao,
                   v_valor AS vl_configuracao,
                   v_usuario AS nm_usuario_atualizacao
              FROM dual
        ) origem
        ON (destino.cd_configuracao = origem.cd_configuracao)
        WHEN MATCHED THEN
            UPDATE SET destino.vl_configuracao = origem.vl_configuracao,
                       destino.nm_usuario_atualizacao = origem.nm_usuario_atualizacao,
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (
                cd_configuracao,
                vl_configuracao,
                nm_usuario_atualizacao,
                dt_atualizacao
            )
            VALUES (
                origem.cd_configuracao,
                origem.vl_configuracao,
                origem.nm_usuario_atualizacao,
                SYSDATE
            );
    END salvar;
END interface_configuracao_pck;
/
