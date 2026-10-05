/* Habilita o contexto de preferências pessoais da tela de detalhes da conta. */
ALTER TABLE interface_preferencia_auditoria
    DROP CONSTRAINT ck_interface_pref_aud_contexto;

ALTER TABLE interface_preferencia_auditoria
    ADD CONSTRAINT ck_interface_pref_aud_contexto
    CHECK (ie_contexto IN ('A', 'B', 'C'));

COMMENT ON COLUMN interface_preferencia_auditoria.ie_contexto IS
    'A = listagem de auditorias; B = itens faturados; C = detalhes da conta.';
