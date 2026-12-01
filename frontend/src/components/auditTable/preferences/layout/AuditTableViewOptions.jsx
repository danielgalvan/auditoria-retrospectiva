import { useState } from "react";

import AppDialog from "../../../dialog/AppDialog";
import AuditColumnLayoutDialog from "./AuditColumnLayoutDialog";
import AuditMultiSortDialog from "../multiSort/AuditMultiSortDialog";
import AuditTableHeader from "../../auditTableHeader/AuditTableHeader";
import { getAuditColumnOptions } from "../../auditColumns";

function AuditTableViewOptions({
  title,
  columnLayout,
  onColumnLayoutChange,
  columnPreferenceOrigin,
  isLoadingColumnPreference,
  columnPreferenceLoadError,
  activateColumnPreference,
  multiSortCriteria,
  onMultiSortCriteriaChange,
  multiSortPreferenceOrigin,
  isLoadingMultiSortPreference,
  multiSortPreferenceLoadError,
  activateMultiSortPreference,
}) {
  const [isColumnLayoutOpen, setIsColumnLayoutOpen] = useState(false);
  const [isMultiSortOpen, setIsMultiSortOpen] = useState(false);
  const [pendingLayoutUpdate, setPendingLayoutUpdate] = useState(null);

  function requestLayoutUpdate(nextLayout, origin = null, closeAfterApply = false) {
    const visibleIds = new Set(nextLayout.visibleColumnIds || []);
    const hiddenSortCriteria = multiSortCriteria.filter(
      ({ columnId }) => !visibleIds.has(columnId),
    );
    if (hiddenSortCriteria.length > 0) {
      setPendingLayoutUpdate({ nextLayout, origin, closeAfterApply, hiddenSortCriteria });
      return;
    }

    onColumnLayoutChange(nextLayout);
    if (origin) activateColumnPreference({ ...origin, preference: nextLayout });
    if (closeAfterApply) setIsColumnLayoutOpen(false);
  }

  function confirmLayoutUpdate() {
    if (!pendingLayoutUpdate) return;
    const { nextLayout, origin, closeAfterApply, hiddenSortCriteria } = pendingLayoutUpdate;
    const hiddenIds = new Set(hiddenSortCriteria.map(({ columnId }) => columnId));
    onMultiSortCriteriaChange((current) =>
      current.filter(({ columnId }) => !hiddenIds.has(columnId)),
    );
    onColumnLayoutChange(nextLayout);
    if (origin) activateColumnPreference({ ...origin, preference: nextLayout });
    if (closeAfterApply) setIsColumnLayoutOpen(false);
    setPendingLayoutUpdate(null);
  }

  function getHiddenSortColumnLabels() {
    const labelsById = new Map(getAuditColumnOptions().map(({ id, label }) => [id, label]));
    return (pendingLayoutUpdate?.hiddenSortCriteria || [])
      .map(({ columnId }) => labelsById.get(columnId) || columnId)
      .join(", ");
  }

  return (
    <>
      <AuditTableHeader
        title={title}
        onOrganizeColumns={() => setIsColumnLayoutOpen(true)}
        organizeColumnsDisabled={isLoadingColumnPreference}
        onConfigureMultiSort={() => setIsMultiSortOpen(true)}
        multiSortDisabled={isLoadingColumnPreference || isLoadingMultiSortPreference}
      />
      {isColumnLayoutOpen && (
        <AuditColumnLayoutDialog
          columnOrder={columnLayout.columnOrder}
          visibleColumnIds={columnLayout.visibleColumnIds}
          columnWidths={columnLayout.columnWidths}
          origin={columnPreferenceOrigin}
          preferenceLoadError={columnPreferenceLoadError}
          onApply={(nextLayout) => requestLayoutUpdate(nextLayout, null, true)}
          onPreferenceActivated={(nextLayout, result) => requestLayoutUpdate(nextLayout, result)}
          onClose={() => setIsColumnLayoutOpen(false)}
        />
      )}
      {isMultiSortOpen && (
        <AuditMultiSortDialog
          visibleColumnIds={columnLayout.visibleColumnIds}
          columnOrder={columnLayout.columnOrder}
          criteria={multiSortCriteria}
          origin={multiSortPreferenceOrigin}
          preferenceLoadError={multiSortPreferenceLoadError}
          onApply={(nextPreference) => {
            onMultiSortCriteriaChange(nextPreference.criteria);
            setIsMultiSortOpen(false);
          }}
          onPreferenceActivated={(nextPreference, result) =>
            activateMultiSortPreference({ ...result, preference: nextPreference })
          }
          onClose={() => setIsMultiSortOpen(false)}
        />
      )}
      {pendingLayoutUpdate && (
        <AppDialog
          title="Colunas usadas na ordenação"
          dialogRole="alertdialog"
          onClose={() => setPendingLayoutUpdate(null)}
          footer={
            <>
              <button
                type="button"
                className="secondary"
                onClick={() => setPendingLayoutUpdate(null)}
              >
                Cancelar
              </button>
              <button type="button" onClick={confirmLayoutUpdate}>
                Ocultar e remover critérios
              </button>
            </>
          }
        >
          <p>
            {getHiddenSortColumnLabels()}{" "}
            {pendingLayoutUpdate.hiddenSortCriteria.length === 1 ? "está" : "estão"} na ordenação
            múltipla. Ao ocultar{" "}
            {pendingLayoutUpdate.hiddenSortCriteria.length === 1 ? "esta coluna" : "estas colunas"},
            os critérios correspondentes serão removidos da ordenação atual. As preferências salvas
            não serão alteradas.
          </p>
        </AppDialog>
      )}
    </>
  );
}

export default AuditTableViewOptions;
