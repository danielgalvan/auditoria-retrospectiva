import { useState } from "react";

import AppDialog from "../../../dialog/AppDialog";
import { useForwardingGroups } from "../hooks/useForwardingGroups";
import "./SendToAnotherGroupDialog.css";

/** Exibe a seleção de grupo de destino antes do encaminhamento Oracle. */
function SendToAnotherGroupDialog({ auditNumber, isOpen, onClose, onConfirm, error, isSaving }) {
  const {
    error: groupsError,
    filter,
    filteredGroups,
    isLoading,
    setFilter,
  } = useForwardingGroups(auditNumber, isOpen);
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [observation, setObservation] = useState("");

  if (!isOpen) return null;

  return (
    <AppDialog
      title="Enviar para outro grupo"
      className="forwarding-groups-dialog"
      onClose={onClose}
      onBackdropClick={onClose}
      footer={
        <>
          <button type="button" className="forwarding-groups-cancel" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={!selectedGroupId || isSaving}
            onClick={() => onConfirm(selectedGroupId, observation)}
          >
            {isSaving ? "Enviando…" : "Confirmar"}
          </button>
        </>
      }
    >
      <div className="forwarding-groups-layout">
        <section className="forwarding-groups-picker" aria-label="Grupos de destino">
          <label htmlFor="forwarding-group-filter">Pesquisar grupo</label>
          <input
            id="forwarding-group-filter"
            type="search"
            value={filter}
            placeholder="Digite o nome do grupo"
            onChange={(event) => setFilter(event.target.value)}
            autoComplete="off"
          />
          {isLoading && <p className="forwarding-groups-feedback">Carregando grupos...</p>}
          {groupsError && <p className="forwarding-groups-error">{groupsError}</p>}
          {!isLoading && !groupsError && (
            <div className="forwarding-groups-list" role="listbox" aria-label="Grupos de auditoria">
              {filteredGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  role="option"
                  aria-selected={selectedGroupId === group.id}
                  className={selectedGroupId === group.id ? "is-selected" : ""}
                  onClick={() => setSelectedGroupId(group.id)}
                >
                  {group.name}
                </button>
              ))}
              {!filteredGroups.length && (
                <p className="forwarding-groups-feedback">Nenhum grupo encontrado.</p>
              )}
            </div>
          )}
        </section>
        <section className="forwarding-groups-observation">
          <label htmlFor="forwarding-group-observation">Observação</label>
          <textarea
            id="forwarding-group-observation"
            value={observation}
            onChange={(event) => setObservation(event.target.value)}
            rows="6"
          />
        </section>
      </div>
      {error && <p className="forwarding-groups-error">{error}</p>}
    </AppDialog>
  );
}

export default SendToAnotherGroupDialog;
