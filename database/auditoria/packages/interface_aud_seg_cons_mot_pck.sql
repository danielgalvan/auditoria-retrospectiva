CREATE OR REPLACE PACKAGE interface_aud_seg_cons_mot_pck AS
    FUNCTION obter_motivo(
        ie_operacao_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER
    ) RETURN NUMBER;
END interface_aud_seg_cons_mot_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_aud_seg_cons_mot_pck AS
    FUNCTION obter_motivo(
        ie_operacao_p IN VARCHAR2,
        cd_estabelecimento_p IN NUMBER
    ) RETURN NUMBER IS
        nr_seq_motivo_w NUMBER;
        ie_tipo_motivo_w VARCHAR2(1);
        ds_configuracao_w VARCHAR2(100);
    BEGIN
        IF ie_operacao_p IS NULL
           OR UPPER(TRIM(ie_operacao_p)) NOT IN ('G', 'L', 'GLOSAR', 'LIBERAR') THEN
            RAISE_APPLICATION_ERROR(-20029, 'Decisão da Segunda Consulta inválida.');
        END IF;

        IF UPPER(TRIM(ie_operacao_p)) IN ('G', 'GLOSAR') THEN
            ie_tipo_motivo_w := 'N';
            ds_configuracao_w := 'MOTIVO_PADRAO_GLOSA_SEGUNDA_CONSULTA';
        ELSE
            ie_tipo_motivo_w := 'S';
            ds_configuracao_w := 'MOTIVO_PADRAO_LIBERACAO_SEGUNDA_CONSULTA';
        END IF;

        BEGIN
            SELECT TO_NUMBER(vl_configuracao)
              INTO nr_seq_motivo_w
              FROM interface_configuracao
             WHERE cd_configuracao = ds_configuracao_w;
        EXCEPTION
            WHEN NO_DATA_FOUND OR VALUE_ERROR OR INVALID_NUMBER THEN
                RAISE_APPLICATION_ERROR(
                    -20026,
                    CASE ie_operacao_p
                        WHEN 'G' THEN 'Cadastre o motivo padrão de glosa em Cadastros > Configurações > Auditoria Segunda Consulta.'
                        ELSE 'Cadastre o motivo padrão de liberação em Cadastros > Configurações > Auditoria Segunda Consulta.'
                    END
                );
        END;

        IF nr_seq_motivo_w IS NULL THEN
            RAISE_APPLICATION_ERROR(
                -20026,
                CASE ie_operacao_p
                    WHEN 'G' THEN 'Cadastre o motivo padrão de glosa em Cadastros > Configurações > Auditoria Segunda Consulta.'
                    ELSE 'Cadastre o motivo padrão de liberação em Cadastros > Configurações > Auditoria Segunda Consulta.'
                END
            );
        END IF;

        interface_auditoria_motivos_pck.validar_motivo(
            nr_seq_motivo_w, cd_estabelecimento_p, ie_tipo_motivo_w
        );

        RETURN nr_seq_motivo_w;
    END obter_motivo;
END interface_aud_seg_cons_mot_pck;
/
