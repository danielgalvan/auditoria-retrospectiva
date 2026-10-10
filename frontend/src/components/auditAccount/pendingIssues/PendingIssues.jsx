import { useEffect, useState } from "react";

import {
  getAuditOccurrences,
  glossAuditOccurrence,
  releaseAuditOccurrence,
} from "../../../services/audit/observations/auditOccurrencesService";
import OccurrenceReasonDialog from "./OccurrenceReasonDialog";
import "./PendingIssues.css";

const STATUS_LEGEND = [
  { label: "Pendente", color: "#f2b600" },
  { label: "Analisada e Ativa", color: "#b941f5" },
  { label: "Analisada e Inativa", color: "#a4a4a4" },
  { label: "Informativa", color: "#1684cd" },
  { label: "Sem fluxo", color: "#ff8b13" },
  { label: "Pendente de análise", color: "#ffe353" },
];
function getStatusColor(status) {
  const normalizedStatus = String(status)
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (normalizedStatus.startsWith("pendente de")) return "#ffe353";

  return (
    STATUS_LEGEND.find(
      (item) => item.label.toLocaleLowerCase("pt-BR") === String(status).toLocaleLowerCase("pt-BR"),
    )?.color || "#a4a4a4"
  );
}

function hasItemContext(itemContext) {
  return Boolean(itemContext?.materialAccountId || itemContext?.procedureAccountId);
}

function PendingIssues({
  auditNumber,
  accountNumber,
  transactionId,
  itemContext = null,
  isReadOnly = false,
}) {
  const occurrenceAccountNumber = itemContext?.accountNumber || accountNumber;
  const [occurrences, setOccurrences] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const [updatingOccurrenceId, setUpdatingOccurrenceId] = useState("");
  const [occurrenceAction, setOccurrenceAction] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadOccurrences() {
      if (!auditNumber || !occurrenceAccountNumber || !hasItemContext(itemContext)) {
        if (active) {
          setOccurrences([]);
          setError("");
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);
      setOccurrences([]);
      setError("");

      try {
        const response = await getAuditOccurrences(
          auditNumber,
          occurrenceAccountNumber,
          itemContext,
        );
        if (active) setOccurrences(response.occurrences || []);
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadOccurrences();
    return () => {
      active = false;
    };
  }, [auditNumber, itemContext, occurrenceAccountNumber]);

  function handleOccurrenceAction(occurrence) {
    if (occurrence.active) {
      setOccurrenceAction({ occurrence, active: false, title: "Liberar Item", motiveType: "S" });
      return;
    }
    setOccurrenceAction({ occurrence, active: true, title: "Glosar", motiveType: "N" });
  }

  async function confirmOccurrenceAction({ reason, opinion }) {
    if (!occurrenceAction) return;
    const { occurrence, active } = occurrenceAction;
    setOccurrenceAction(null);
    if (active) {
      setUpdatingOccurrenceId(occurrence.id);
      setError("");
      try {
        const response = await glossAuditOccurrence(
          auditNumber,
          occurrenceAccountNumber,
          occurrence.id,
          {
            reason,
            opinion,
            itemContext: itemContext || {},
          },
        );
        setOccurrences(response.occurrences || []);
      } catch (glossError) {
        setError(glossError.message || "Não foi possível aplicar a glosa da ocorrência.");
      } finally {
        setUpdatingOccurrenceId("");
      }
      return;
    }
    setUpdatingOccurrenceId(occurrence.id);
    setError("");
    try {
      const response = await releaseAuditOccurrence(
        auditNumber,
        occurrenceAccountNumber,
        occurrence.id,
        {
          reason,
          opinion,
          transactionId,
          itemContext: itemContext || {},
        },
      );
      setOccurrences(response.occurrences || []);
    } catch (releaseError) {
      setError(releaseError.message || "Não foi possível liberar o item.");
    } finally {
      setUpdatingOccurrenceId("");
    }
  }

  return (
    <aside className="pending-issues" aria-label="Ocorrências do item">
      <div className="pending-issues-box">
        <div className="pending-issues-header">
          <h2>
            ⚠&ensp;Ocorrências
            {hasItemContext(itemContext) && !isLoading && !error ? ` (${occurrences.length})` : ""}
          </h2>
          <div className="pending-issues-legend">
            <div className="pending-issues-legend-menu">
              <button type="button" onClick={() => setIsLegendOpen((open) => !open)}>
                Mostrar legendas
              </button>
              {isLegendOpen && (
                <div className="pending-issues-legend-popover">
                  <strong>Status da ocorrência</strong>
                  {STATUS_LEGEND.map((item) => (
                    <span key={item.label}>
                      <i style={{ "--status-color": item.color }} />
                      {item.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        {isLoading && (
          <div className="pending-issues-loading" role="status">
            <span className="pending-issues-spinner" aria-hidden="true" />
            <span>Carregando ocorrências...</span>
          </div>
        )}
        {error && <p className="pending-issues-error">{error}</p>}
        {!isLoading && !error && !hasItemContext(itemContext) && (
          <p>Selecione um item para consultar as ocorrências.</p>
        )}
        {!isLoading && !error && hasItemContext(itemContext) && occurrences.length === 0 && (
          <p>Não há ocorrências para este item.</p>
        )}
        {!isLoading && !error && occurrences.length > 0 && (
          <ul>
            {occurrences.map((occurrence, index) => (
              <li key={occurrence.id || `${occurrence.status}-${occurrence.description}-${index}`}>
                <i
                  className="pending-issues-status"
                  style={{ "--status-color": getStatusColor(occurrence.status) }}
                  title={occurrence.status}
                />
                <span>{occurrence.description}</span>
                {occurrence.id && (
                  <button
                    type="button"
                    className={`pending-issues-action${occurrence.active ? " is-deactivate" : " is-activate"}`}
                    disabled={isReadOnly || updatingOccurrenceId === occurrence.id}
                    onClick={() => handleOccurrenceAction(occurrence)}
                  >
                    {updatingOccurrenceId === occurrence.id
                      ? "Atualizando..."
                      : occurrence.active
                        ? "Inativar"
                        : "Ativar"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {occurrenceAction && (
        <OccurrenceReasonDialog
          title={occurrenceAction.title}
          motiveType={occurrenceAction.motiveType}
          onClose={() => setOccurrenceAction(null)}
          onConfirm={confirmOccurrenceAction}
        />
      )}
    </aside>
  );
}

export default PendingIssues;
