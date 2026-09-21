/* Migra o CID auditado do escopo análise + conta para o escopo exclusivo da análise. */
/* Executar uma única vez antes de compilar a INTERFACE_AUDITORIA_CID_PCK atualizada. */
ALTER TABLE interface_cid_auditor_conta_analise MODIFY nr_seq_conta NULL;

ALTER TABLE interface_cid_auditor_conta_analise
    DROP CONSTRAINT uk_interface_cid_auditor_conta_analise;

UPDATE interface_cid_auditor_conta_analise
   SET nr_seq_conta = NULL;

ALTER TABLE interface_cid_auditor_conta_analise
    ADD CONSTRAINT uk_interface_cid_auditor_analise
    UNIQUE (nr_seq_analise);

COMMIT;
