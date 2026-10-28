import { useState } from "react";

import OccurrenceReasonDialog from "./OccurrenceReasonDialog";
import OccurrenceObservationPanel from "./OccurrenceObservationPanel";
import useAuditOccurrences from "./useAuditOccurrences";
import { getOccurrenceType, getStatusColor, STATUS_LEGEND } from "./auditOccurrencesPresentation";
import "../shared/PendingAuditPanel.css";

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
  const [localLegendOpen, setLocalLegendOpen] = useState(false);
  const isLegendOpen = legendOpen ?? localLegendOpen;
  const toggleLegend = onToggleLegend || (() => setLocalLegendOpen((open) => !open));
  const {
    occurrenceAccountNumber,
    effectiveItemContext,
    hasContext,
    occurrences,
    isLoading,
    error,
    typeFilter,
    setTypeFilter,
    filteredOccurrences,
    selectedOccurrence,
    setSelectedOccurrenceId,
    updatingOccurrenceId,
    occurrenceAction,
    setOccurrenceAction,
    handleOccurrenceAction,
    confirmOccurrenceAction,
  } = useAuditOccurrences({
    auditNumber,
    accountNumber,
    transactionId,
    itemContext,
    accountOnly,
  });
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
