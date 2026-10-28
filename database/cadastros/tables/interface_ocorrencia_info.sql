CREATE TABLE interface_ocorrencia_info (
    nr_seq_ocorrencia             NUMBER(10)    NOT NULL,
    dt_inicio                     DATE          DEFAULT SYSDATE NOT NULL,
    nm_usuario_criacao            VARCHAR2(100) NOT NULL,
    dt_revisao                    DATE          DEFAULT SYSDATE NOT NULL,
    nm_usuario_revisao            VARCHAR2(100) NOT NULL,
    ds_descricao_tecnica          CLOB,
    ie_vis_desc_tecnica            CHAR(1)       DEFAULT 'N' NOT NULL,
    ds_indicacoes                 CLOB,
    ie_vis_indicacoes              CHAR(1)       DEFAULT 'N' NOT NULL,
    ds_criterios_liberacao        CLOB,
    ie_vis_criterios_liberacao     CHAR(1)       DEFAULT 'N' NOT NULL,
    ds_criterios_remuneracao      CLOB,
    ie_vis_criterios_remuneracao   CHAR(1)       DEFAULT 'N' NOT NULL,
    ds_criterios_intercambio      CLOB,
    ie_vis_criterios_intercambio   CHAR(1)       DEFAULT 'N' NOT NULL,
    ds_referencias                CLOB,
    ie_vis_referencias             CHAR(1)       DEFAULT 'N' NOT NULL,

    CONSTRAINT pk_int_ocorr_info
        PRIMARY KEY (nr_seq_ocorrencia),
    CONSTRAINT ck_int_ocorr_info_vis
        CHECK (
            ie_vis_desc_tecnica IN ('S', 'N')
            AND ie_vis_indicacoes IN ('S', 'N')
            AND ie_vis_criterios_liberacao IN ('S', 'N')
            AND ie_vis_criterios_remuneracao IN ('S', 'N')
            AND ie_vis_criterios_intercambio IN ('S', 'N')
            AND ie_vis_referencias IN ('S', 'N')
        )
);

COMMENT ON TABLE interface_ocorrencia_info IS
    'Textos informativos e controles de exibição dos protocolos de ocorrência na interface.';
COMMENT ON COLUMN interface_ocorrencia_info.nr_seq_ocorrencia IS
    'Referência lógica para PLS_OCORRENCIA.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_ocorrencia_info.dt_inicio IS
    'Data e hora de criação das informações do protocolo.';
COMMENT ON COLUMN interface_ocorrencia_info.nm_usuario_criacao IS
    'Usuário que criou as informações do protocolo.';
COMMENT ON COLUMN interface_ocorrencia_info.dt_revisao IS
    'Data e hora da última atualização das informações do protocolo.';
COMMENT ON COLUMN interface_ocorrencia_info.nm_usuario_revisao IS
    'Usuário responsável pela última atualização das informações do protocolo.';
