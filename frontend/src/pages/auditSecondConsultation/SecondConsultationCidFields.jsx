import { useEffect, useState } from "react";

import AppDialog from "../../components/dialog/AppDialog";
import { useAuditedCid } from "../../components/auditAccount/data/useAuditedCid";
import {
  getSecondConsultationCidEditability,
  updateSecondConsultationAuditedCid,
} from "../../services/audit/account/auditedCidService";
import { displayValue } from "../../utils/displayValue";

const CID_SLOTS = [
  { position: 1, label: "CID principal (audit.)" },
  { position: 2, label: "CID secundário 1 (audit.)" },
  { position: 3, label: "CID secundário 2 (audit.)" },
];

function SecondConsultationCidFields({ auditNumber, accountCids, isLoading }) {
  const cids = accountCids.find((item) => item.auditedCids?.length)?.auditedCids || [];
  const cid = useAuditedCid(
    { nrSeqAnalise: auditNumber, auditedCids: cids },
    { updateCid: updateSecondConsultationAuditedCid },
  );
  const [loadedAccess, setLoadedAccess] = useState(null);
  const access =
    loadedAccess?.auditNumber === auditNumber
      ? loadedAccess
      : {
          status: "loading",
          canEdit: false,
          message: "Verificando acesso ao grupo de 2ª Consulta...",
        };
  const [saveError, setSaveError] = useState("");
  const isReadOnly = isLoading || access.status === "loading" || !access.canEdit;
  const readOnlyMessage = isLoading
    ? "Carregando o CID do atendimento."
    : access.message || "O CID só pode ser alterado por auditores do grupo de 2ª Consulta.";

  useEffect(() => {
    let active = true;
    getSecondConsultationCidEditability(auditNumber)
      .then((result) => {
        if (active) {
          setLoadedAccess({
            auditNumber,
            status: "ready",
            canEdit: Boolean(result.canEdit),
            message: result.message || "",
          });
        }
      })
      .catch((error) => {
        if (active) {
          setLoadedAccess({
            auditNumber,
            status: "ready",
            canEdit: false,
            message: error.message || "Não foi possível verificar o acesso ao CID.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [auditNumber]);
  const highestPosition = cid.auditedCids.reduce(
    (highest, item) => Math.max(highest, item.position),
    0,
  );
  const visibleSlots = Math.max(1, Math.min(CID_SLOTS.length, highestPosition + 1));

  async function saveCid() {
    setSaveError("");
    try {
      await cid.save();
    } catch (error) {
      setSaveError(error.message || "Não foi possível salvar o CID.");
    }
  }

  async function clearCid(position) {
    setSaveError("");
    try {
      await cid.clear(position);
    } catch (error) {
      setSaveError(error.message || "Não foi possível remover o CID.");
    }
  }

  return (
    <section
      className="second-consultation-sheet__cid-section"
      aria-labelledby="encounter-cid-title"
    >
      <h3 id="encounter-cid-title">CID do atendimento</h3>
      {!access.canEdit && access.status === "ready" && (
        <p className="second-consultation-sheet__empty" role="status">
          {access.message}
        </p>
      )}
      <div className="second-consultation-sheet__cid-encounters">
        {accountCids.map((item) => (
          <div className="second-consultation-sheet__field" key={item.accountNumber}>
            {accountCids.length > 1 && <span>Conta {item.accountNumber}</span>}
            <strong>{displayValue(item.display)}</strong>
          </div>
        ))}
        {!accountCids.length && (
          <div className="second-consultation-sheet__field">
            <strong>—</strong>
          </div>
        )}
      </div>

      <div className="second-consultation-sheet__audited-cids">
        {CID_SLOTS.slice(0, visibleSlots).map((slot) => {
          const auditedCid = cid.getCid(slot.position);
          return (
            <div className="second-consultation-sheet__field" key={slot.position}>
              <span>{slot.label}</span>
              {auditedCid ? (
                <span className="second-consultation-sheet__cid-value">
                  <strong>{auditedCid.display}</strong>
                  <button
                    type="button"
                    className="second-consultation-sheet__text-action"
                    onClick={() => {
                      setSaveError("");
                      cid.open(slot.position);
                    }}
                    disabled={cid.isSaving || isReadOnly}
                    title={isReadOnly ? readOnlyMessage : "Alterar CID"}
                  >
                    Alterar
                  </button>
                  <button
                    type="button"
                    className="second-consultation-sheet__cid-remove"
                    onClick={() => clearCid(slot.position)}
                    disabled={
                      cid.isSaving || isReadOnly || (slot.position === 1 && highestPosition > 1)
                    }
                    title={
                      slot.position === 1 && highestPosition > 1
                        ? "Remova os CIDs secundários antes do CID principal"
                        : isReadOnly
                          ? readOnlyMessage
                          : "Excluir CID"
                    }
                    aria-label={`Excluir ${slot.label}`}
                  >
                    ×
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="second-consultation-sheet__text-action"
                  onClick={() => {
                    setSaveError("");
                    cid.open(slot.position);
                  }}
                  disabled={isReadOnly}
                  title={isReadOnly ? readOnlyMessage : undefined}
                >
                  + Inserir CID
                </button>
              )}
            </div>
          );
        })}
      </div>
      {saveError && !cid.isDialogOpen && (
        <p className="second-consultation-cid-error" role="alert">
          {saveError}
        </p>
      )}

      {cid.isDialogOpen && (
        <AppDialog
          title={CID_SLOTS.find((slot) => slot.position === cid.position)?.label || "Informar CID"}
          className="second-consultation-cid-dialog"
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
                onClick={saveCid}
                disabled={cid.isSaving || !cid.cid.trim()}
              >
                {cid.isSaving ? "Salvando..." : "Salvar"}
              </button>
            </>
          }
        >
          <label htmlFor="second-consultation-audited-cid">Código ou descrição do CID</label>
          <div className="second-consultation-cid-autocomplete">
            <input
              id="second-consultation-audited-cid"
              value={cid.cid}
              onChange={(event) => cid.setCid(event.target.value)}
              onBlur={() => window.setTimeout(cid.validateCid, 150)}
              aria-describedby={cid.cidError ? "second-consultation-cid-error" : undefined}
              aria-invalid={Boolean(cid.cidError)}
              autoComplete="off"
              autoFocus
            />
            {cid.cidSuggestions.length > 0 && (
              <ul role="listbox" aria-label="Sugestões de CID">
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
          {cid.isSearchingCid && (
            <span className="second-consultation-cid-feedback">Buscando CIDs...</span>
          )}
          {cid.cidError && (
            <span id="second-consultation-cid-error" className="second-consultation-cid-error">
              {cid.cidError}
            </span>
          )}
          {saveError && (
            <p className="second-consultation-cid-error" role="alert">
              {saveError}
            </p>
          )}
        </AppDialog>
      )}
    </section>
  );
}

export default SecondConsultationCidFields;
