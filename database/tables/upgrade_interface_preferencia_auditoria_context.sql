/* Isola preferências da listagem de auditorias das preferências dos itens faturados. */
ALTER TABLE interface_preferencia_auditoria
    ADD (ie_contexto CHAR(1) DEFAULT 'A' NOT NULL);

ALTER TABLE interface_preferencia_auditoria
    DROP CONSTRAINT uk_interface_pref_aud_escopo;

ALTER TABLE interface_preferencia_auditoria
    ADD CONSTRAINT uk_interface_pref_aud_escopo
    UNIQUE (ie_contexto, ie_tipo_preferencia, ie_tipo_escopo, ds_chave_escopo);

ALTER TABLE interface_preferencia_auditoria
    ADD CONSTRAINT ck_interface_pref_aud_contexto
    CHECK (ie_contexto IN ('A', 'B'));

COMMENT ON COLUMN interface_preferencia_auditoria.ie_contexto IS
    'A = listagem de auditorias; B = tabela de itens faturados.';
