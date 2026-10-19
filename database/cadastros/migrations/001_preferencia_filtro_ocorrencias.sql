/* Habilita o contexto O para as preferências pessoais dos filtros de ocorrências. */
ALTER TABLE interface_preferencia_filtro_cadastro
    ADD CONSTRAINT ck_int_pref_filtro_contexto_v2
    CHECK (ie_contexto IN ('C', 'G', 'P', 'N', 'S', 'E', 'V', 'T', 'U', 'O'));

ALTER TABLE interface_preferencia_filtro_cadastro
    ADD CONSTRAINT ck_int_pref_filtro_classif_v2
    CHECK (
        (ie_contexto = 'G' AND nr_seq_classificacao > 0)
        OR (ie_contexto IN ('C', 'P', 'N', 'S', 'E', 'V', 'T', 'U', 'O')
            AND nr_seq_classificacao = 0)
    );

ALTER TABLE interface_preferencia_filtro_cadastro
    DROP CONSTRAINT ck_int_pref_filtro_contexto;

ALTER TABLE interface_preferencia_filtro_cadastro
    DROP CONSTRAINT ck_int_pref_filtro_classif;

ALTER TABLE interface_preferencia_filtro_cadastro
    RENAME CONSTRAINT ck_int_pref_filtro_contexto_v2 TO ck_int_pref_filtro_contexto;

ALTER TABLE interface_preferencia_filtro_cadastro
    RENAME CONSTRAINT ck_int_pref_filtro_classif_v2 TO ck_int_pref_filtro_classif;
