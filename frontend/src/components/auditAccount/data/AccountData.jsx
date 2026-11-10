import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import { displayValue } from "../../../utils/displayValue";
import AppDialog from "../../dialog/AppDialog";
import { useAuditedCid } from "./useAuditedCid";
import "./AccountData.css";

const AUDITED_CID_SLOTS = [
  { position: 1, label: "CID principal (audit.)" },
  { position: 2, label: "CID secundário 1 (audit.)" },
  { position: 3, label: "CID secundário 2 (audit.)" },
];

function AccountData({ audit, isReadOnly = false }) {
  const cid = useAuditedCid(audit);
  const highestCidPosition = cid.auditedCids.reduce(
    (highest, item) => Math.max(highest, item.position),
    0,
  );
  const visibleCidSlots = Math.max(1, Math.min(AUDITED_CID_SLOTS.length, highestCidPosition + 1));
  const hasSecondaryCids = cid.auditedCids.some((item) => item.position > 1);
  const value = (key) => displayValue(audit?.[key]);
  const accountPeriod = displayValue(
    [audit?.periodStart, audit?.periodEnd].filter(Boolean).join(" – "),
  );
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
        {AUDITED_CID_SLOTS.slice(0, visibleCidSlots).map((slot) => {
          const auditedCid = cid.getCid(slot.position);
          return (
            <div className="account-data-row" key={slot.position}>
              <span>{slot.label}</span>
              {auditedCid ? (
                <span className="audited-cid-value">
                  <strong>{auditedCid.display}</strong>
                  <button
                    type="button"
                    className="edit-audited-cid"
                    aria-label={`Alterar ${slot.label}`}
                    onClick={() => cid.open(slot.position)}
                    disabled={cid.isSaving || isReadOnly}
                    title={isReadOnly ? getReadOnlyAuditMessage() : "Alterar CID"}
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    className="clear-audited-cid"
                    aria-label={`Excluir ${slot.label}`}
                    onClick={() => cid.clear(slot.position)}
                    disabled={
                      cid.isSaving || isReadOnly || (slot.position === 1 && hasSecondaryCids)
                    }
                    title={
                      isReadOnly
                        ? getReadOnlyAuditMessage()
                        : slot.position === 1 && hasSecondaryCids
                          ? "Remova os CIDs secundários antes do CID principal"
                          : "Excluir CID"
                    }
                  >
                    ×
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="account-data-action"
                  onClick={() => cid.open(slot.position)}
                  disabled={isReadOnly}
                  title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
                >
                  + Inserir CID
                </button>
              )}
            </div>
          );
        })}
      </div>
      {cid.isDialogOpen && <CidDialog cid={cid} />}
    </section>
  );
}
function CidDialog({ cid }) {
  const titles = {
    1: "Informar CID principal auditado",
    2: "Informar CID secundário 1 auditado",
    3: "Informar CID secundário 2 auditado",
  };

  return (
    <AppDialog
      title={titles[cid.position]}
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
                  <span title={`${item.code} – ${item.description}`}>
                    <strong>{item.code}</strong> – {item.description}
                  </span>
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
