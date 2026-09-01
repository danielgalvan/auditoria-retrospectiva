import { useState } from "react";

import { updateAuditedCid } from "../../../services/auditedCidService";
import "./AccountData.css";

function AccountData({ audit, accountNumber }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [cid, setCid] = useState("");
  const [auditedCid, setAuditedCid] = useState();
  const [isSaving, setIsSaving] = useState(false);
  const value = (key) => audit?.[key] || "Informar Valor";

  const currentAuditedCid = auditedCid ?? audit?.auditedCid ?? "";

  async function saveAuditedCid() {
    if (!cid.trim()) return;

    setIsSaving(true);
    try {
      const updatedAudit = await updateAuditedCid(audit.nrSeqAnalise, accountNumber, cid);
      setAuditedCid(updatedAudit.auditedCid);
      setIsDialogOpen(false);
      setCid("");
    } catch (error) {
      console.error("Erro ao salvar CID da auditoria:", error);
    } finally {
      setIsSaving(false);
    }
  }

  async function clearAuditedCid() {
    setIsSaving(true);
    try {
      const updatedAudit = await updateAuditedCid(audit.nrSeqAnalise, accountNumber, "");
      setAuditedCid(updatedAudit.auditedCid);
    } catch (error) {
      console.error("Erro ao remover CID da auditoria:", error);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="account-data">
      <h2>Dados da conta</h2>
      <div className="account-data-rows">
        <DataRow label="Nº lote" value={value("batch")} />
        <DataRow label="Tipo guia" value={value("type")} />
        <DataRow label="Valor conta" value={value("releasedValue")} />
        <DataRow label="Dt. criação lote" value={value("lotCreationDate")} />
        <DataRow label="Prestador" value={value("provider")} />
        <DataRow label="Beneficiário" value={value("beneficiary")} />
        <DataRow
          label="Cód. beneficiário"
          value={value("codBeneficiario")}
          hint="Código do beneficiário"
        />
        <DataRow label="CID principal (prest.)" value={value("cid")} />
        <div className="account-data-row">
          <span>CID principal (audit.)</span>
          {currentAuditedCid ? (
            <span className="audited-cid-value">
              <strong>{currentAuditedCid}</strong>
              <button
                type="button"
                className="clear-audited-cid"
                aria-label="Excluir CID auditado"
                title="Excluir CID"
                onClick={clearAuditedCid}
                disabled={isSaving}
              >
                ×
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="account-data-action"
              onClick={() => setIsDialogOpen(true)}
            >
              + Inserir CID
            </button>
          )}
        </div>
      </div>
      {isDialogOpen && (
        <div
          className="cid-dialog-backdrop"
          role="presentation"
          onMouseDown={() => setIsDialogOpen(false)}
        >
          <div
            className="cid-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cid-dialog-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h3 id="cid-dialog-title">Informar Cid</h3>
            <label htmlFor="audited-cid">Cid</label>
            <input
              id="audited-cid"
              type="text"
              value={cid}
              onChange={(event) => setCid(event.target.value)}
              autoFocus
            />
            <div className="cid-dialog-actions">
              <button
                type="button"
                onClick={() => setIsDialogOpen(false)}
                disabled={isSaving}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="primary"
                onClick={saveAuditedCid}
                disabled={isSaving || !cid.trim()}
              >
                {isSaving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function DataRow({ label, value, hint }) {
  return (
    <div className="account-data-row">
      <span title={hint}>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default AccountData;
