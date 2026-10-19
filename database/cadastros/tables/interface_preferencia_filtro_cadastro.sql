CREATE TABLE interface_preferencia_filtro_cadastro (
    nr_sequencia          NUMBER(10)    NOT NULL,
    nm_usuario            VARCHAR2(100) NOT NULL,
    ie_contexto           CHAR(1)       NOT NULL,
    nr_seq_classificacao  NUMBER(10)    DEFAULT 0 NOT NULL,
    ds_filtros            CLOB          NOT NULL,
    dt_criacao            DATE          DEFAULT SYSDATE NOT NULL,
    dt_atualizacao        DATE          DEFAULT SYSDATE NOT NULL,

    CONSTRAINT pk_int_pref_filtro_cadastro
        PRIMARY KEY (nr_sequencia),
    CONSTRAINT uk_int_pref_filtro_cadastro
        UNIQUE (nm_usuario, ie_contexto, nr_seq_classificacao),
    CONSTRAINT ck_int_pref_filtro_usuario
        CHECK (LENGTH(TRIM(nm_usuario)) > 0 AND nm_usuario = UPPER(TRIM(nm_usuario))),
    CONSTRAINT ck_int_pref_filtro_contexto
        CHECK (ie_contexto IN ('C', 'G', 'P', 'N', 'S', 'E', 'V', 'T', 'U', 'O')),
    CONSTRAINT ck_int_pref_filtro_classif
        CHECK (
            (ie_contexto = 'G' AND nr_seq_classificacao > 0)
            OR (ie_contexto IN ('C', 'P', 'N', 'S', 'E', 'V', 'T', 'U', 'O') AND nr_seq_classificacao = 0)
        ),
    CONSTRAINT ck_int_pref_filtro_json
        CHECK (ds_filtros IS JSON)
);

COMMENT ON TABLE interface_preferencia_filtro_cadastro IS
    'Filtros pessoais das telas de Cadastros da interface, sem alteração de tabelas do core.';
COMMENT ON COLUMN interface_preferencia_filtro_cadastro.nr_sequencia IS
    'Identificador da preferência de filtros.';
COMMENT ON COLUMN interface_preferencia_filtro_cadastro.nm_usuario IS
    'Usuário autenticado proprietário dos filtros, armazenado em maiúsculas.';
COMMENT ON COLUMN interface_preferencia_filtro_cadastro.ie_contexto IS
    'C = classificações; G = grupos; P = perfis; N = motivos de glosa; S = motivos de liberação; E = equipe; V = vínculo enfermeiro/médico; T = motivos TISS de glosa; U = papéis por usuário; O = ocorrências.';
COMMENT ON COLUMN interface_preferencia_filtro_cadastro.nr_seq_classificacao IS
    'Classificação do contexto G; zero nos demais contextos.';
COMMENT ON COLUMN interface_preferencia_filtro_cadastro.ds_filtros IS
    'Filtros da tela em formato JSON.';
COMMENT ON COLUMN interface_preferencia_filtro_cadastro.dt_criacao IS
    'Data de criação da preferência.';
COMMENT ON COLUMN interface_preferencia_filtro_cadastro.dt_atualizacao IS
    'Data do último salvamento automático dos filtros.';

CREATE SEQUENCE interface_preferencia_filtro_cadastro_seq
    START WITH 1
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;
