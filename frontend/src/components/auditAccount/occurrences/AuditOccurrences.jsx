import { useEffect, useState } from "react";

import {
  getAuditOccurrences,
  glossAuditOccurrence,
  releaseAuditOccurrence,
} from "../../../services/audit/observations/auditOccurrencesService";
import OccurrenceReasonDialog from "./OccurrenceReasonDialog";
import OccurrenceObservationPanel from "./OccurrenceObservationPanel";
import "../shared/PendingAuditPanel.css";

const STATUS_LEGEND = [
  { label: "Pendente", color: "#f2b600" },
  { label: "Analisada e Ativa", color: "#b941f5" },
  { label: "Analisada e Inativa", color: "#a4a4a4" },
  { label: "Informativa", color: "#1684cd" },
  { label: "Sem fluxo", color: "#ff8b13" },
  { label: "Pendente de análise", color: "#ffe353" },
];
const EMPTY_ITEM_CONTEXT = Object.freeze({});

function getOccurrenceType(type) {
  const normalizedType = String(type || "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalizedType === "glosa") {
    return { value: "glosa", label: "Glosa", className: "is-glosa" };
  }
  if (normalizedType === "ocorrencia") {
    return { value: "occurrence", label: "Ocorrência", className: "is-occurrence" };
  }
  return { value: "unknown", label: "Tipo não informado", className: "is-unknown" };
}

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

export function OccurrenceLegendControl({ isOpen, onToggle, placement = "below" }) {
  return (
    <div
      className={`pending-issues-legend-menu${placement === "above" ? " pending-issues-legend-menu--above" : ""}`}
    >
      <button type="button" onClick={onToggle} aria-expanded={isOpen}>
        Mostrar legendas
      </button>
      {isOpen && (
        <div className="pending-issues-legend-popover">
          <strong>Status da glosa ou ocorrência</strong>
          {STATUS_LEGEND.map((item) => (
            <span key={item.label}>
              <i style={{ "--status-color": item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function AuditOccurrences({
  auditNumber,
  accountNumber,
  transactionId,
  itemContext = null,
  accountOnly = false,
  isReadOnly = false,
  showLegendControl = true,
  showTypeFilter = false,
  showDetailsPanel = false,
  legendOpen,
  onToggleLegend,
}) {
  const occurrenceAccountNumber = accountOnly ? accountNumber : itemContext?.accountNumber;
  const hasContext =
    accountOnly || (Boolean(itemContext?.accountNumber) && hasItemContext(itemContext));
  const effectiveItemContext = accountOnly ? EMPTY_ITEM_CONTEXT : itemContext || EMPTY_ITEM_CONTEXT;
  const [occurrences, setOccurrences] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [localLegendOpen, setLocalLegendOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedOccurrenceId, setSelectedOccurrenceId] = useState("");
  const isLegendOpen = legendOpen ?? localLegendOpen;
  const toggleLegend = onToggleLegend || (() => setLocalLegendOpen((open) => !open));
  const [updatingOccurrenceId, setUpdatingOccurrenceId] = useState("");
  const [occurrenceAction, setOccurrenceAction] = useState(null);
  const filteredOccurrences =
    typeFilter === "all"
      ? occurrences
      : occurrences.filter((occurrence) => getOccurrenceType(occurrence.type).value === typeFilter);
  const selectedOccurrence =
    filteredOccurrences.find(
      (occurrence) => String(occurrence.id || "") === selectedOccurrenceId,
    ) ||
    filteredOccurrences[0] ||
    null;

  useEffect(() => {
    let active = true;

    async function loadOccurrences() {
      if (!auditNumber || !occurrenceAccountNumber || !hasContext) {
        if (active) {
          setOccurrences([]);
          setSelectedOccurrenceId("");
          setError("");
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);
      setOccurrences([]);
      setSelectedOccurrenceId("");
      setError("");

      try {
        const response = await getAuditOccurrences(
          auditNumber,
          occurrenceAccountNumber,
          effectiveItemContext,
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
  }, [auditNumber, effectiveItemContext, hasContext, occurrenceAccountNumber]);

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
            itemContext: effectiveItemContext,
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
          itemContext: effectiveItemContext,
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
    <aside
      className={`pending-issues${showDetailsPanel ? " pending-issues--with-details" : ""}`}
      aria-label={accountOnly ? "Glosas e ocorrências da conta" : "Glosas e ocorrências do item"}
    >
      <div className={showDetailsPanel ? "audit-occurrences-dialog__layout" : undefined}>
        <div className="pending-issues-box">
          <div className="pending-issues-header">
            <h2>
              ⚠&ensp;Glosas e ocorrências
              {hasContext && !isLoading && !error ? ` (${filteredOccurrences.length})` : ""}
            </h2>
            {(showTypeFilter || showLegendControl) && (
              <div className="pending-issues-header-controls">
                {showTypeFilter && (
                  <label className="pending-issues-type-filter">
                    <span>Exibir</span>
                    <select
                      aria-label="Filtrar glosas e ocorrências"
                      value={typeFilter}
                      onChange={(event) => setTypeFilter(event.target.value)}
                    >
                      <option value="all">Todos</option>
                      <option value="glosa">Glosas</option>
                      <option value="occurrence">Ocorrências</option>
                    </select>
                  </label>
                )}
                {showLegendControl && (
                  <div className="pending-issues-legend">
                    <OccurrenceLegendControl isOpen={isLegendOpen} onToggle={toggleLegend} />
                  </div>
                )}
              </div>
            )}
          </div>
          {isLoading && (
            <div className="pending-issues-loading" role="status">
              <span className="pending-issues-spinner" aria-hidden="true" />
              <span>Carregando glosas e ocorrências...</span>
            </div>
          )}
          {error && <p className="pending-issues-error">{error}</p>}
          {!isLoading && !error && !hasContext && (
            <p>Selecione um item para consultar glosas e ocorrências.</p>
          )}
          {!isLoading && !error && hasContext && occurrences.length === 0 && (
            <p>Não há glosas ou ocorrências para {accountOnly ? "esta conta" : "este item"}.</p>
          )}
          {!isLoading && !error && occurrences.length > 0 && filteredOccurrences.length === 0 && (
            <p>
              Não há {typeFilter === "glosa" ? "glosas" : "ocorrências"} para{" "}
              {accountOnly ? "esta conta" : "este item"}.
            </p>
          )}
          {!isLoading && !error && filteredOccurrences.length > 0 && (
            <ul>
              {filteredOccurrences.map((occurrence, index) => {
                const type = getOccurrenceType(occurrence.type);
                const isSelected =
                  String(occurrence.id || "") === String(selectedOccurrence?.id || "");
                const summary = (
                  <>
                    <i
                      className="pending-issues-status"
                      style={{ "--status-color": getStatusColor(occurrence.status) }}
                      title={occurrence.status}
                    />
                    <span
                      className={`pending-issues-type-badge ${type.className}`}
                      title={type.label}
                    >
                      {type.label}
                    </span>
                    {occurrence.code && (
                      <span className="pending-issues-code">{occurrence.code}</span>
                    )}
                    <span className="pending-issues-description">{occurrence.description}</span>
                  </>
                );
                return (
                  <li
                    key={occurrence.id || `${occurrence.status}-${occurrence.description}-${index}`}
                    className={isSelected && showDetailsPanel ? "is-selected" : undefined}
                  >
                    {showDetailsPanel && occurrence.id ? (
                      <button
                        type="button"
                        className="pending-issues-select"
                        aria-label={`Selecionar ${type.label}: ${occurrence.code ? `${occurrence.code} - ` : ""}${occurrence.description}`}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedOccurrenceId(String(occurrence.id))}
                      >
                        {summary}
                      </button>
                    ) : (
                      <span className="pending-issues-summary">{summary}</span>
                    )}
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
                );
              })}
            </ul>
          )}
        </div>
        {showDetailsPanel && (
          <OccurrenceObservationPanel
            auditNumber={auditNumber}
            accountNumber={occurrenceAccountNumber}
            itemContext={effectiveItemContext}
            occurrence={selectedOccurrence}
          />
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

export default AuditOccurrences;
