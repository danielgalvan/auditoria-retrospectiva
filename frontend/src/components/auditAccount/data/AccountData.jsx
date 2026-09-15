import { useEffect, useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import { updateAuditedCid } from "../../../services/auditedCidService";
import { searchCids } from "../../../services/accountCidService";
import "./AccountData.css";

function AccountData({ audit, accountNumber, isReadOnly = false }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [cid, setCid] = useState("");
  const [selectedCid, setSelectedCid] = useState(null);
  const [cidSuggestions, setCidSuggestions] = useState([]);
  const [cidError, setCidError] = useState("");
  const [isSearchingCid, setIsSearchingCid] = useState(false);
  const [auditedCid, setAuditedCid] = useState();
  const [isSaving, setIsSaving] = useState(false);
  const value = (key) => audit?.[key] || "Informar Valor";

  const currentAuditedCid = auditedCid ?? audit?.auditedCid ?? "";

  useEffect(() => {
    const term = cid.trim();
    if (!isDialogOpen || selectedCid || term.length < 2) {
      return undefined;
    }

    const timeoutId = window.setTimeout(async () => {
      setIsSearchingCid(true);
      try {
        setCidSuggestions(await searchCids(term));
      } catch (error) {
        console.error("Erro ao buscar CIDs:", error);
        setCidSuggestions([]);
      } finally {
        setIsSearchingCid(false);
      }
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [cid, isDialogOpen, selectedCid]);

  function formatCid(cidItem) {
    return `${cidItem.code} – ${cidItem.description}`;
  }

  function selectCid(cidItem) {
    setSelectedCid(cidItem);
    setCid(formatCid(cidItem));
    setCidError("");
    setCidSuggestions([]);
  }

  async function validateCid() {
    const typedCode = cid.trim().split(/\s*[–-]\s*/)[0].trim();
    if (!typedCode) return null;

    try {
      const results = await searchCids(typedCode);
      const cidItem = results.find(
        (item) => item.code.toUpperCase() === typedCode.toUpperCase(),
      );
      if (!cidItem) {
        setSelectedCid(null);
        setCidError("CID não encontrado.");
        return null;
      }

      selectCid(cidItem);
      return cidItem;
    } catch (error) {
      console.error("Erro ao validar CID:", error);
      setCidError("Não foi possível validar o CID.");
      return null;
    }
  }

  function closeCidDialog() {
    setIsDialogOpen(false);
    setCid("");
    setSelectedCid(null);
    setCidSuggestions([]);
    setCidError("");
  }

  async function saveAuditedCid() {
    const cidToSave = selectedCid || await validateCid();
    if (!cidToSave) return;

    setIsSaving(true);
    try {
      const updatedAudit = await updateAuditedCid(
        audit.nrSeqAnalise,
        accountNumber,
        cidToSave.code,
      );
      setAuditedCid(updatedAudit.auditedCid);
      closeCidDialog();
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
        <DataRow label="Nº lote" value={value("batch")} hint="Número do lote" />
        <DataRow label="Tipo guia" value={value("type")} />
        <DataRow label="Valor conta" value={value("releasedValue")} />
        <DataRow label="Dt. criação lote" value={value("lotCreationDate")} hint="Data de criação do lote" />
        <DataRow label="Prestador" value={value("provider")} />
        <DataRow label="Beneficiário" value={value("beneficiary")} />
        <DataRow
          label="Cód. beneficiário"
          value={value("codBeneficiario")}
          hint="Código do beneficiário"
        />
        <DataRow label="CID principal (prest.)" value={value("cid")} hint="CID principal informado pelo prestador" />
        <div className="account-data-row">
          <span title="CID principal informado pelo auditor">CID principal (audit.)</span>
          {currentAuditedCid ? (
            <span className="audited-cid-value">
              <strong>{currentAuditedCid}</strong>
              <button
                type="button"
                className="clear-audited-cid"
                aria-label="Excluir CID auditado"
                title="Excluir CID"
                onClick={clearAuditedCid}
                disabled={isSaving || isReadOnly}
                title={isReadOnly ? getReadOnlyAuditMessage() : "Excluir CID"}
              >
                ×
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="account-data-action"
              onClick={() => setIsDialogOpen(true)}
              disabled={isReadOnly}
              title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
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
          onMouseDown={closeCidDialog}
        >
          <div
            className="cid-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cid-dialog-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h3 id="cid-dialog-title">Informar CID principal auditado</h3>
            <label htmlFor="audited-cid">Código ou descrição do CID</label>
            <div className="cid-autocomplete">
              <input
                id="audited-cid"
                type="text"
                value={cid}
                onChange={(event) => {
                  const nextCid = event.target.value;
                  setCid(nextCid);
                  setSelectedCid(null);
                  setCidError("");
                  if (nextCid.trim().length < 2) setCidSuggestions([]);
                }}
                onBlur={() => window.setTimeout(validateCid, 150)}
                aria-describedby={cidError ? "audited-cid-error" : undefined}
                aria-invalid={Boolean(cidError)}
                autoComplete="off"
                autoFocus
              />
              {cidSuggestions.length > 0 && (
                <ul className="cid-suggestions" role="listbox" aria-label="Sugestões de CID">
                  {cidSuggestions.map((item) => (
                    <li key={item.code} role="option" aria-selected={false}>
                      <button type="button" onMouseDown={() => selectCid(item)}>
                        <strong>{item.code}</strong> – {item.description}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {isSearchingCid && <span className="cid-search-status">Buscando CIDs...</span>}
            {cidError && <span id="audited-cid-error" className="cid-error">{cidError}</span>}
            <div className="cid-dialog-actions">
              <button
                type="button"
                onClick={closeCidDialog}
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
