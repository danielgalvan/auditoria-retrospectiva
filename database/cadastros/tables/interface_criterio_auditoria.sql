CREATE TABLE interface_criterio_auditoria (
    nr_sequencia          NUMBER(10) NOT NULL,
    cd_estabelecimento    NUMBER(10) NOT NULL,
    ds_criterio           VARCHAR2(120 CHAR) NOT NULL,
    ie_tipo_regra         CHAR(1) NOT NULL,
    dt_inicio_vigencia    DATE NOT NULL,
    dt_fim_vigencia       DATE,
    ie_tipo_valor         CHAR(1),
    ie_operador           VARCHAR2(2),
    ie_logica_procedimento CHAR(1) DEFAULT 'O',
    vl_minimo             NUMBER(15,2),
    vl_maximo             NUMBER(15,2),
    ie_situacao           CHAR(1) DEFAULT 'A' NOT NULL,
    nm_usuario            VARCHAR2(100) NOT NULL,
    dt_criacao            DATE DEFAULT SYSDATE NOT NULL,
    dt_atualizacao        DATE DEFAULT SYSDATE NOT NULL,
    CONSTRAINT pk_interface_criterio_auditoria PRIMARY KEY (nr_sequencia),
    CONSTRAINT ck_interface_criterio_tipo CHECK (ie_tipo_regra IN ('V', 'P')),
    CONSTRAINT ck_interface_criterio_situacao CHECK (ie_situacao IN ('A', 'I')),
    CONSTRAINT ck_interface_criterio_vigencia CHECK (
        dt_fim_vigencia IS NULL OR TRUNC(dt_fim_vigencia) >= TRUNC(dt_inicio_vigencia)
    ),
    CONSTRAINT ck_interface_criterio_regra CHECK (
        (ie_tipo_regra = 'V'
         AND ie_tipo_valor IN ('C', 'L')
         AND ie_operador IN ('LT', 'EQ', 'GT', 'BT')
         AND ie_logica_procedimento IS NULL
         AND vl_minimo IS NOT NULL
         AND ((ie_operador = 'BT' AND vl_maximo IS NOT NULL AND vl_minimo <= vl_maximo)
              OR (ie_operador <> 'BT' AND vl_maximo IS NULL)))
        OR
        (ie_tipo_regra = 'P'
         AND ie_tipo_valor IS NULL
         AND ie_operador IS NULL
         AND ie_logica_procedimento IS NOT NULL
         AND ie_logica_procedimento IN ('O', 'E')
         AND vl_minimo IS NULL
         AND vl_maximo IS NULL)
    )
);

CREATE SEQUENCE interface_criterio_auditoria_seq
    START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

CREATE INDEX ix_interface_criterio_auditoria
    ON interface_criterio_auditoria (cd_estabelecimento, ie_situacao, dt_inicio_vigencia, dt_fim_vigencia);

COMMENT ON TABLE interface_criterio_auditoria IS
    'Critérios gerenciais para filtrar análises e finalizar grupos técnicos em lote.';
COMMENT ON COLUMN interface_criterio_auditoria.ie_tipo_regra IS
    'V = faixa de valor calculado/liberado; P = presença de procedimento na conta.';
COMMENT ON COLUMN interface_criterio_auditoria.ie_tipo_valor IS
    'C = valor calculado; L = valor liberado. Glosado não é considerado.';
COMMENT ON COLUMN interface_criterio_auditoria.ie_operador IS
    'LT = menor que; EQ = igual; GT = maior que; BT = entre, incluindo os limites.';
COMMENT ON COLUMN interface_criterio_auditoria.ie_logica_procedimento IS
    'O = qualquer procedimento selecionado (OU); E = todos os procedimentos selecionados.';
