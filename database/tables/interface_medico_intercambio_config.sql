/* Seleção de membros médicos do Tasy disponíveis no relatório de intercâmbio. */
CREATE TABLE interface_medico_intercambio_config (
    nr_seq_membro_grupo NUMBER(10)    NOT NULL,
    ie_ativo            CHAR(1)       DEFAULT 'N' NOT NULL,
    nm_usuario          VARCHAR2(100) NOT NULL,
    dt_atualizacao      DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_med_interc_config PRIMARY KEY (nr_seq_membro_grupo),
    CONSTRAINT ck_int_med_interc_ativo CHECK (ie_ativo IN ('S', 'N'))
);

COMMENT ON TABLE interface_medico_intercambio_config IS
    'Médicos do Tasy habilitados pela interface para seleção no relatório de intercâmbio.';
COMMENT ON COLUMN interface_medico_intercambio_config.nr_seq_membro_grupo IS
    'Referência lógica para PLS_MEMBRO_GRUPO_AUD.NR_SEQUENCIA.';
COMMENT ON COLUMN interface_medico_intercambio_config.ie_ativo IS
    'S = disponível no relatório de intercâmbio; N = não disponível.';
