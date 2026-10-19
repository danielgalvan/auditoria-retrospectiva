CREATE TABLE interface_ocorrencia_config (
    nr_seq_ocorrencia  NUMBER(10)    NOT NULL,
    ie_tipo_ocorrencia CHAR(1),
    ie_habilitado      CHAR(1)       DEFAULT 'N' NOT NULL,
    nm_usuario         VARCHAR2(100) NOT NULL,
    dt_atualizacao     DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_interface_ocorrencia_config
        PRIMARY KEY (nr_seq_ocorrencia),
    CONSTRAINT ck_interface_ocorrencia_tipo
        CHECK (ie_tipo_ocorrencia IN ('A', 'P') OR ie_tipo_ocorrencia IS NULL),
    CONSTRAINT ck_interface_ocorrencia_hab
        CHECK (ie_habilitado IN ('S', 'N'))
);

COMMENT ON TABLE interface_ocorrencia_config IS
    'Tipo e habilitação das ocorrências cadastradas na interface de auditoria.';
COMMENT ON COLUMN interface_ocorrencia_config.nr_seq_ocorrencia IS
    'Referência lógica para PLS_OCORRENCIA.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_ocorrencia_config.ie_tipo_ocorrencia IS
    'A = Alertas; P = Protocolos.';
COMMENT ON COLUMN interface_ocorrencia_config.ie_habilitado IS
    'S = disponível na interface; N = não disponível. Ausência de configuração equivale a N.';
COMMENT ON COLUMN interface_ocorrencia_config.nm_usuario IS
    'Último usuário que alterou a configuração da ocorrência.';
COMMENT ON COLUMN interface_ocorrencia_config.dt_atualizacao IS
    'Data e hora da última alteração da configuração.';
