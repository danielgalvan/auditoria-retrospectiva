import { useState } from "react";

import AppDialog from "../dialog/AppDialog";
import AuditColumnPreferenceControls from "./AuditColumnPreferenceControls";
import { getMultiSortColumnOptions } from "./auditColumns";
import { DEFAULT_AUDIT_MULTI_SORT, normalizeAuditMultiSort } from "./auditMultiSort";
import "./AuditPreferenceDialogs.css";
import "./AuditMultiSortDialog.css";

function AuditMultiSortDialog({
  visibleColumnIds,
  columnOrder,
  criteria = DEFAULT_AUDIT_MULTI_SORT,
  origin,
  preferenceLoadError = "",
  onApply,
  onPreferenceActivated,
  onClose,
}) {
  const [draftCriteria, setDraftCriteria] = useState(() =>
    normalizeAuditMultiSort({ criteria }, visibleColumnIds),
  );
  const [selectedAvailableId, setSelectedAvailableId] = useState(null);
  const [selectedCriterionId, setSelectedCriterionId] = useState(null);
  const allVisibleColumns = getMultiSortColumnOptions(visibleColumnIds, columnOrder);
  const columnsById = new Map(allVisibleColumns.map((column) => [column.id, column]));
  const selectedCriterionIndex = draftCriteria.findIndex(
    ({ columnId }) => columnId === selectedCriterionId,
  );
  const selectedCriteriaIds = new Set(draftCriteria.map(({ columnId }) => columnId));
  const availableColumns = allVisibleColumns.filter(({ id }) => !selectedCriteriaIds.has(id));

  function addCriterion() {
    if (!selectedAvailableId) return;
    setDraftCriteria((current) => [
      ...current,
      { columnId: selectedAvailableId, direction: "asc" },
    ]);
    setSelectedCriterionId(selectedAvailableId);
    setSelectedAvailableId(null);
  }

  function removeCriterion() {
    if (!selectedCriterionId) return;
    setDraftCriteria((current) =>
      current.filter(({ columnId }) => columnId !== selectedCriterionId),
    );
    setSelectedCriterionId(null);
  }

  function moveCriterion(direction) {
    if (selectedCriterionIndex < 0) return;
    const nextIndex = selectedCriterionIndex + direction;
    if (nextIndex < 0 || nextIndex >= draftCriteria.length) return;
    setDraftCriteria((current) => {
      const reordered = [...current];
      [reordered[selectedCriterionIndex], reordered[nextIndex]] = [
        reordered[nextIndex],
        reordered[selectedCriterionIndex],
      ];
      return reordered;
    });
  }

  function changeDirection(columnId, direction) {
    setDraftCriteria((current) =>
      current.map((criterion) =>
        criterion.columnId === columnId ? { ...criterion, direction } : criterion,
      ),
    );
  }

  function activatePreference(nextPreference, nextOrigin) {
    const normalized = normalizeAuditMultiSort(nextPreference, visibleColumnIds);
    setDraftCriteria(normalized);
    setSelectedCriterionId(null);
    setSelectedAvailableId(null);
    onPreferenceActivated({ criteria: normalized }, nextOrigin);
  }

  return (
    <AppDialog
      title="Ordenação por múltiplas colunas"
      className="audit-multi-sort-dialog"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" onClick={() => onApply({ criteria: draftCriteria })}>
            Aplicar
          </button>
        </>
      }
    >
      <AuditColumnPreferenceControls
        origin={origin}
        initialError={preferenceLoadError}
        preferenceType="multi_sort"
        preferenceLabel="ordenação múltipla"
        normalizePreference={(preference) => ({
          criteria: normalizeAuditMultiSort(preference, visibleColumnIds),
        })}
        getDefaultPreference={() => ({ criteria: [] })}
        getPreference={() => ({ criteria: draftCriteria })}
        onPreferenceActivated={activatePreference}
      />

      <div className="audit-multi-sort-content">
        <section className="audit-multi-sort-section">
          <h3>Colunas visíveis ({availableColumns.length + draftCriteria.length})</h3>
          <div className="audit-multi-sort-list" role="listbox" aria-label="Colunas visíveis">
            {availableColumns.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={selectedAvailableId === id}
                className={`audit-multi-sort-option${selectedAvailableId === id ? " is-selected" : ""}`}
                onClick={() => {
                  setSelectedAvailableId(id);
                  setSelectedCriterionId(null);
                }}
              >
                {label}
              </button>
            ))}
            {availableColumns.length === 0 && (
              <p className="audit-multi-sort-empty">
                Todas as colunas visíveis já foram adicionadas.
              </p>
            )}
          </div>
        </section>

        <div className="audit-multi-sort-controls" aria-label="Ações dos critérios">
          <button
            type="button"
            onClick={addCriterion}
            disabled={!selectedAvailableId}
            aria-label="Adicionar critério"
            title="Adicionar critério"
          >
            →
          </button>
          <button
            type="button"
            onClick={removeCriterion}
            disabled={!selectedCriterionId}
            aria-label="Remover critério"
            title="Remover critério"
          >
            ←
          </button>
          <span />
          <button
            type="button"
            onClick={() => moveCriterion(-1)}
            disabled={selectedCriterionIndex <= 0}
            aria-label="Aumentar prioridade"
            title="Aumentar prioridade"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => moveCriterion(1)}
            disabled={
              selectedCriterionIndex < 0 || selectedCriterionIndex >= draftCriteria.length - 1
            }
            aria-label="Diminuir prioridade"
            title="Diminuir prioridade"
          >
            ↓
          </button>
        </div>

        <section className="audit-multi-sort-section">
          <h3>Colunas ordenadas ({draftCriteria.length})</h3>
          <div
            className="audit-multi-sort-criteria"
            role="listbox"
            aria-label="Critérios de ordenação"
          >
            {draftCriteria.map(({ columnId, direction }, index) => (
              <div
                key={columnId}
                className={`audit-multi-sort-criterion${selectedCriterionId === columnId ? " is-selected" : ""}`}
                role="option"
                aria-selected={selectedCriterionId === columnId}
              >
                <button
                  type="button"
                  className="audit-multi-sort-criterion-label"
                  onClick={() => {
                    setSelectedCriterionId(columnId);
                    setSelectedAvailableId(null);
                  }}
                >
                  <span className="audit-multi-sort-priority">{index + 1}</span>
                  <span>{columnsById.get(columnId)?.label ?? columnId}</span>
                </button>
                <label>
                  <span className="sr-only">
                    Direção de {columnsById.get(columnId)?.label ?? columnId}
                  </span>
                  <select
                    aria-label={`Direção de ${columnsById.get(columnId)?.label ?? columnId}`}
                    value={direction}
                    onChange={(event) => changeDirection(columnId, event.target.value)}
                  >
                    <option value="asc">Crescente</option>
                    <option value="desc">Decrescente</option>
                  </select>
                </label>
              </div>
            ))}
            {draftCriteria.length === 0 && (
              <p className="audit-multi-sort-empty">
                Nenhum critério. A ordem padrão da consulta será mantida.
              </p>
            )}
          </div>
        </section>
      </div>
      <p className="audit-multi-sort-note">
        A prioridade segue a ordem dos critérios. Só é possível ordenar colunas visíveis.
      </p>
    </AppDialog>
  );
}

export default AuditMultiSortDialog;
