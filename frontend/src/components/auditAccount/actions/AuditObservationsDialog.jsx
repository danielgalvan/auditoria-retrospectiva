import { useEffect, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import {
  createAuditObservation,
  deleteAuditObservation,
  getAuditObservations,
  updateAuditObservation,
} from "../../../services/auditObservationsService";
import AuditObservationDetail from "./AuditObservationDetail";
import AuditObservationsGrid from "./AuditObservationsGrid";

function AuditObservationsDialog({ auditNumber, accountNumber, isReadOnly = false, onClose }) {
  const [observations, setObservations] = useState({ audit: [], account: [] });
  const [selected, setSelected] = useState({ audit: null, account: null });
  const [detail, setDetail] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getAuditObservations(auditNumber, accountNumber)
      .then((data) => {
        if (active) setObservations(data);
      })
      .catch(() => {
        if (active) setError("Não foi possível carregar as observações.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auditNumber, accountNumber, reloadKey]);

  const refresh = () => setReloadKey((current) => current + 1);
  const saveDetail = async (text) => {
    try {
      if (detail.observation?.sequence)
        await updateAuditObservation(
          auditNumber,
          accountNumber,
          detail.scope,
          detail.observation.sequence,
          text,
        );
      else await createAuditObservation(auditNumber, accountNumber, detail.scope, text);
      setDetail(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const deleteSelected = async () => {
    try {
      await deleteAuditObservation(
        auditNumber,
        accountNumber,
        toDelete.scope,
        toDelete.observation.sequence,
      );
      setToDelete(null);
      setSelected((current) => ({ ...current, [toDelete.scope]: null }));
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const panel = (scope, title, dateField) =>
    detail?.scope === scope ? (
      <AuditObservationDetail
        key={detail.observation?.sequence || "new"}
        title={detail.observation?.sequence ? `Editar — ${title}` : `Nova — ${title}`}
        observation={detail.observation}
        onSave={saveDetail}
        onClose={() => setDetail(null)}
        isReadOnly={isReadOnly}
      />
    ) : (
      <AuditObservationsGrid
        title={title}
        observations={observations[scope]}
        isLoading={isLoading}
        dateField={dateField}
        selected={selected[scope]}
        onSelect={(observation) => setSelected((current) => ({ ...current, [scope]: observation }))}
        onAdd={() => setDetail({ scope, observation: null })}
        onEdit={() => setDetail({ scope, observation: selected[scope] })}
        onDelete={() => setToDelete({ scope, observation: selected[scope] })}
        isReadOnly={isReadOnly}
      />
    );

  return (
    <>
      <AppDialog
        title={`Observações — Auditoria nº ${auditNumber} · Conta nº ${accountNumber}`}
        className="audit-observations-dialog"
        onClose={onClose}
        closeLabel="Fechar observações"
        footer={
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        }
      >
        <div className="audit-observations-content">
          {error && <p className="audit-observations-error">{error}</p>}
          <div className="audit-observations-grid">
            {panel("audit", "Observações", "registeredAt")}
            {panel("account", "Observações A500", "updatedAt")}
          </div>
        </div>
      </AppDialog>
      {toDelete && (
        <AppDialog
          title="Excluir observação"
          footer={
            <>
              <button type="button" onClick={() => setToDelete(null)}>
                Cancelar
              </button>
              <button type="button" className="audit-observations-delete" onClick={deleteSelected}>
                Excluir
              </button>
            </>
          }
        >
          <p>Excluir esta observação?</p>
        </AppDialog>
      )}
    </>
  );
}

export default AuditObservationsDialog;
