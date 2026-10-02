ALTER TABLE interface_preferencia_filtro_cadastro
    DROP CONSTRAINT ck_int_pref_filtro_contexto;

ALTER TABLE interface_preferencia_filtro_cadastro
    ADD CONSTRAINT ck_int_pref_filtro_contexto
    CHECK (ie_contexto IN ('C', 'G', 'P', 'N', 'S'));

ALTER TABLE interface_preferencia_filtro_cadastro
    DROP CONSTRAINT ck_int_pref_filtro_classif;

ALTER TABLE interface_preferencia_filtro_cadastro
    ADD CONSTRAINT ck_int_pref_filtro_classif
    CHECK (
        (ie_contexto = 'G' AND nr_seq_classificacao > 0)
        OR (ie_contexto IN ('C', 'P', 'N', 'S') AND nr_seq_classificacao = 0)
    );

COMMENT ON COLUMN interface_preferencia_filtro_cadastro.ie_contexto IS
    'C = classificações; G = grupos; P = perfis; N = motivos de glosa; S = motivos de liberação.';
