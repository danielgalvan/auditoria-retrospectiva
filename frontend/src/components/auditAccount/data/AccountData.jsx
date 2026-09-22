import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import AppDialog from "../../dialog/AppDialog";
import { useAuditedCid } from "./useAuditedCid";
import "./AccountData.css";

function AccountData({ audit, isReadOnly = false }) {
  const cid = useAuditedCid(audit);
  const value = (key) => audit?.[key] || "Informar Valor";
  const accountPeriod =
    [audit?.periodStart, audit?.periodEnd].filter(Boolean).join(" – ") || "Informar Valor";
  return (
    <section className="account-data">
      <h2>Dados da conta</h2>
      <div className="account-data-rows">
        <DataRow label="Nº lote" value={value("batch")} />
        <DataRow label="Valor conta" value={value("releasedValue")} />
        <DataRow label="Período conta" value={accountPeriod} />
        <DataRow label="Prestador" value={value("provider")} />
        <DataRow label="Beneficiário" value={value("beneficiary")} />
        <DataRow label="Nº carteirinha" value={value("cardNumber")} />
        <DataRow label="CID principal (prest.)" value={value("cid")} />
        <div className="account-data-row">
          <span>CID principal (audit.)</span>
          {cid.auditedCid ? (
            <span className="audited-cid-value">
              <strong>{cid.auditedCid}</strong>
              <button
                type="button"
                className="clear-audited-cid"
                aria-label="Excluir CID auditado"
                onClick={cid.clear}
                disabled={cid.isSaving || isReadOnly}
                title={isReadOnly ? getReadOnlyAuditMessage() : "Excluir CID"}
              >
                ×
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="account-data-action"
              onClick={cid.open}
              disabled={isReadOnly}
              title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
            >
              + Inserir CID
            </button>
          )}
        </div>
      </div>
      {cid.isDialogOpen && <CidDialog cid={cid} />}
    </section>
  );
}
function CidDialog({ cid }) {
  return (
    <AppDialog
      title="Informar CID principal auditado"
      className="cid-dialog"
      onClose={cid.close}
      onBackdropClick={cid.close}
      footer={
        <>
          <button type="button" onClick={cid.close} disabled={cid.isSaving}>
            Cancelar
          </button>
          <button
            type="button"
            className="primary"
            onClick={cid.save}
            disabled={cid.isSaving || !cid.cid.trim()}
          >
            {cid.isSaving ? "Salvando..." : "Salvar"}
          </button>
        </>
      }
    >
      <label htmlFor="audited-cid">Código ou descrição do CID</label>
      <div className="cid-autocomplete">
        <input
          id="audited-cid"
          value={cid.cid}
          onChange={(event) => cid.setCid(event.target.value)}
          onBlur={() => window.setTimeout(cid.validateCid, 150)}
          aria-describedby={cid.cidError ? "audited-cid-error" : undefined}
          aria-invalid={Boolean(cid.cidError)}
          autoComplete="off"
          autoFocus
        />
        {cid.cidSuggestions.length > 0 && (
          <ul className="cid-suggestions" role="listbox" aria-label="Sugestões de CID">
            {cid.cidSuggestions.map((item) => (
              <li key={item.code} role="option">
                <button type="button" onMouseDown={() => cid.selectCid(item)}>
                  <strong>{item.code}</strong> – {item.description}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {cid.isSearchingCid && <span className="cid-search-status">Buscando CIDs...</span>}
      {cid.cidError && (
        <span id="audited-cid-error" className="cid-error">
          {cid.cidError}
        </span>
      )}
    </AppDialog>
  );
}
function DataRow({ label, value }) {
  return (
    <div className="account-data-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
export default AccountData;
