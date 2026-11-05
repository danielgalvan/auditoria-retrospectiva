import { useMemo, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import "../shared/PendingAuditPanel.css";
import "../occurrences/AuditOccurrencesDialog.css";
import "./AdvanceAuditOccurrencesDialog.css";

const EMPTY_OCCURRENCES = [];

function AdvanceAuditOccurrencesDialog({
  item,
  onClose,
  dialogTitle,
  occurrenceListTitle = "Glosas e ocorrências do item",
}) {
  const occurrences = item?.occurrences || EMPTY_OCCURRENCES;
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedOccurrenceKey, setSelectedOccurrenceKey] = useState(0);
  const filteredOccurrences = useMemo(
    () =>
      occurrences
        .map((occurrence, index) => ({ occurrence, index }))
        .filter(
          ({ occurrence }) =>
            typeFilter === "all" ||
            (typeFilter === "glosa"
              ? String(occurrence.type).toUpperCase() === "G"
              : String(occurrence.type).toUpperCase() !== "G"),
        ),
    [occurrences, typeFilter],
  );
  const selectedEntry =
    filteredOccurrences.find(({ index }) => index === selectedOccurrenceKey) ||
    filteredOccurrences[0] ||
    null;
  const itemLabel = item?.description || item?.code || "";

  return (
    <AppDialog
      title={dialogTitle || `Glosas e ocorrências do item ${itemLabel}`.trim()}
      className="audit-occurrences-dialog advance-audit-occurrences-dialog"
      onClose={onClose}
      closeLabel="Fechar glosas e ocorrências"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <div className="audit-occurrences-dialog__layout advance-audit-occurrences-dialog__layout">
        <aside className="pending-issues" aria-label={occurrenceListTitle}>
          <section className="pending-issues-box">
            <div className="pending-issues-header">
              <h2>
                ⚠&ensp;{occurrenceListTitle} ({occurrences.length})
              </h2>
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
            </div>
            {filteredOccurrences.length === 0 ? (
              <p>Não há registros para este filtro.</p>
            ) : (
              <ul>
                {filteredOccurrences.map(({ occurrence, index }) => {
                  const isGlosa = String(occurrence.type).toUpperCase() === "G";
                  const label = isGlosa ? "Glosa" : "Ocorrência";
                  const isSelected = selectedEntry?.index === index;
                  return (
                    <li
                      key={`${occurrence.id || "occurrence"}-${index}`}
                      className={isSelected ? "is-selected" : undefined}
                    >
                      <button
                        type="button"
                        className="pending-issues-select"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedOccurrenceKey(index)}
                      >
                        <span
                          className={`pending-issues-type-badge ${isGlosa ? "is-glosa" : "is-occurrence"}`}
                        >
                          {label}
                        </span>
                        {occurrence.code && (
                          <span className="pending-issues-code">{occurrence.code}</span>
                        )}
                        <span className="pending-issues-description">
                          {occurrence.description || "Sem descrição"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
        <OccurrenceDetails occurrence={selectedEntry?.occurrence} />
      </div>
    </AppDialog>
  );
}

function OccurrenceDetails({ occurrence }) {
  return (
    <section className="audit-occurrence-details" aria-label="Detalhes do registro">
      <h3>Detalhes do registro</h3>
      {!occurrence ? (
        <p className="audit-occurrence-details__empty">
          Selecione uma glosa ou ocorrência à esquerda.
        </p>
      ) : (
        <>
          <div className="advance-audit-occurrence-metadata">
            {[
              ["Grupo", occurrence.group],
              ["Origem", occurrence.origin],
              ["Regra", occurrence.ruleNumber],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <span key={label}>
                  <strong>{label}:</strong> {value}
                </span>
              ))}
          </div>
          <DetailSection title="Observação da glosa/ocorrência" value={occurrence.notes} />
          <DetailSection title="Mensagem externa" value={occurrence.externalMessage} />
        </>
      )}
    </section>
  );
}

function DetailSection({ title, value }) {
  return (
    <section className="audit-occurrence-details__section">
      <h4>{title}</h4>
      <div className="audit-occurrence-details__value">
        {value?.trim() || <span>Não informada.</span>}
      </div>
    </section>
  );
}

export default AdvanceAuditOccurrencesDialog;
