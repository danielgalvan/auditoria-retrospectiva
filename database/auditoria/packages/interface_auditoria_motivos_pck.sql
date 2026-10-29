/* Validação e regras compartilhadas do catálogo de motivos de decisão. */
CREATE OR REPLACE PACKAGE interface_auditoria_motivos_pck AS
    FUNCTION motivo_elegivel (
        ie_situacao_p IN pls_mot_lib_analise_conta.ie_situacao%TYPE,
        ie_analise_conta_med_p IN pls_mot_lib_analise_conta.ie_analise_conta_med%TYPE,
        ie_tipo_conta_p IN pls_mot_lib_analise_conta.ie_tipo_conta%TYPE,
        ie_pre_analise_p IN pls_mot_lib_analise_conta.ie_pre_analise%TYPE,
        ie_reconsistencia_p IN pls_mot_lib_analise_conta.ie_reconsistencia%TYPE,
        ie_substitui_item_p IN pls_mot_lib_analise_conta.ie_substitui_item%TYPE,
        ie_documento_fisico_p IN pls_mot_lib_analise_conta.ie_documento_fisico%TYPE,
        ie_glosa_manual_p IN pls_mot_lib_analise_conta.ie_glosa_manual%TYPE,
        ie_liberacao_especial_p IN pls_mot_lib_analise_conta.ie_liberacao_especial%TYPE,
        ie_tipo_conta_alvo_p IN VARCHAR2,
        ie_escopo_p IN VARCHAR2
    ) RETURN VARCHAR2;

    FUNCTION motivo_disponivel (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2
    ) RETURN BOOLEAN;

    PROCEDURE validar_motivo (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2
    );

    PROCEDURE obter_configuracao_motivo (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2,
        ds_parecer_p IN VARCHAR2,
        ie_obriga_parecer_p OUT VARCHAR2,
        ie_validar_parecer_p IN VARCHAR2 DEFAULT 'S'
    );
END interface_auditoria_motivos_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_motivos_pck AS
    FUNCTION motivo_elegivel (
        ie_situacao_p IN pls_mot_lib_analise_conta.ie_situacao%TYPE,
        ie_analise_conta_med_p IN pls_mot_lib_analise_conta.ie_analise_conta_med%TYPE,
        ie_tipo_conta_p IN pls_mot_lib_analise_conta.ie_tipo_conta%TYPE,
        ie_pre_analise_p IN pls_mot_lib_analise_conta.ie_pre_analise%TYPE,
        ie_reconsistencia_p IN pls_mot_lib_analise_conta.ie_reconsistencia%TYPE,
        ie_substitui_item_p IN pls_mot_lib_analise_conta.ie_substitui_item%TYPE,
        ie_documento_fisico_p IN pls_mot_lib_analise_conta.ie_documento_fisico%TYPE,
        ie_glosa_manual_p IN pls_mot_lib_analise_conta.ie_glosa_manual%TYPE,
        ie_liberacao_especial_p IN pls_mot_lib_analise_conta.ie_liberacao_especial%TYPE,
        ie_tipo_conta_alvo_p IN VARCHAR2,
        ie_escopo_p IN VARCHAR2
    ) RETURN VARCHAR2 IS
    BEGIN
        IF NVL(ie_situacao_p, '?') <> 'A'
           OR NVL(ie_analise_conta_med_p, 'S') <> 'S' THEN
            RETURN 'N';
        END IF;

        IF ie_escopo_p = 'C' THEN
            IF NOT (ie_tipo_conta_p IS NULL OR ie_tipo_conta_p IN ('A', 'L')) THEN
                RETURN 'N';
            END IF;
        ELSIF ie_escopo_p = 'A' THEN
            IF ie_tipo_conta_p IS NOT NULL
               AND ie_tipo_conta_p <> 'A'
               AND (ie_tipo_conta_alvo_p IS NULL
                    OR ie_tipo_conta_p <> ie_tipo_conta_alvo_p) THEN
                RETURN 'N';
            END IF;
        ELSE
            RETURN 'N';
        END IF;

        IF NOT (ie_pre_analise_p = 'S'
                OR ie_reconsistencia_p = 'S'
                OR ie_substitui_item_p = 'S'
                OR ie_documento_fisico_p = 'S'
                OR ie_glosa_manual_p = 'S'
                OR ie_liberacao_especial_p = 'S') THEN
            RETURN 'S';
        END IF;

        RETURN 'N';
    END motivo_elegivel;

    FUNCTION motivo_disponivel (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2
    ) RETURN BOOLEAN IS
        qt_motivos_w NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO qt_motivos_w
          FROM pls_mot_lib_analise_conta
         WHERE nr_sequencia = nr_seq_motivo_p
           AND ie_tipo_motivo = UPPER(TRIM(ie_tipo_motivo_p))
           AND cd_estabelecimento = cd_estabelecimento_p
           AND interface_auditoria_motivos_pck.motivo_elegivel(
                   ie_situacao,
                   ie_analise_conta_med,
                   ie_tipo_conta,
                   ie_pre_analise,
                   ie_reconsistencia,
                   ie_substitui_item,
                   ie_documento_fisico,
                   ie_glosa_manual,
                   ie_liberacao_especial,
                   NULL,
                   'C'
               ) = 'S';

        RETURN qt_motivos_w > 0;
    END motivo_disponivel;

    PROCEDURE validar_motivo (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2
    ) IS
    BEGIN
        IF NOT motivo_disponivel(
            nr_seq_motivo_p,
            cd_estabelecimento_p,
            ie_tipo_motivo_p
        ) THEN
            RAISE_APPLICATION_ERROR(
                -20002,
                'Motivo de glosa/liberação não está disponível para esta operação.'
            );
        END IF;
    END validar_motivo;

    PROCEDURE obter_configuracao_motivo (
        nr_seq_motivo_p IN NUMBER,
        cd_estabelecimento_p IN NUMBER,
        ie_tipo_motivo_p IN VARCHAR2,
        ds_parecer_p IN VARCHAR2,
        ie_obriga_parecer_p OUT VARCHAR2,
        ie_validar_parecer_p IN VARCHAR2 DEFAULT 'S'
    ) IS
    BEGIN
        SELECT ie_obriga_parecer
          INTO ie_obriga_parecer_p
          FROM interface_motivo_auditoria_config
         WHERE nr_seq_motivo_tasy = nr_seq_motivo_p
           AND cd_estabelecimento = cd_estabelecimento_p
           AND ie_tipo_motivo = UPPER(TRIM(ie_tipo_motivo_p))
           AND ie_ativo = 'S';

        IF ie_obriga_parecer_p = 'S'
           AND NVL(ie_validar_parecer_p, 'S') = 'S'
           AND TRIM(ds_parecer_p) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20005, 'O parecer é obrigatório para este motivo.');
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20004, 'Motivo inativo na configuração da interface.');
    END obter_configuracao_motivo;
END interface_auditoria_motivos_pck;
/
