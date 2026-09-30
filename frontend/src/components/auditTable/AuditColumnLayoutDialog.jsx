import { useState } from "react";

import AppDialog from "../dialog/AppDialog";
import AuditColumnPreferenceControls from "./AuditColumnPreferenceControls";
import "./AuditPreferenceDialogs.css";
import {
  DEFAULT_AUDIT_COLUMN_ORDER,
  DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  getAuditColumnsInOrder,
  getAuditColumnOptions,
  REQUIRED_AUDIT_COLUMN_ID,
} from "./auditColumns";
import "./AuditColumnLayoutDialog.css";

function createLayout(columnOrder, visibleColumnIds) {
  const orderedIds = getAuditColumnsInOrder(columnOrder).map(({ id }) => id);
  const requestedVisibleIds = new Set(visibleColumnIds);
  const visibleIds = orderedIds.filter(
    (id) => id === REQUIRED_AUDIT_COLUMN_ID || requestedVisibleIds.has(id),
  );
  const hiddenIds = orderedIds.filter((id) => !visibleIds.includes(id));

  return { visibleIds, hiddenIds };
}

function AuditColumnLayoutDialog({
  columnOrder = DEFAULT_AUDIT_COLUMN_ORDER,
  visibleColumnIds = DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  columnWidths = {},
  origin,
  preferenceLoadError = "",
  onApply,
  onPreferenceActivated,
  onClose,
}) {
  const [layout, setLayout] = useState(() => createLayout(columnOrder, visibleColumnIds));
  const [draftColumnWidths, setDraftColumnWidths] = useState(columnWidths);
  const [selectedVisibleId, setSelectedVisibleId] = useState(null);
  const [selectedHiddenId, setSelectedHiddenId] = useState(null);
  const [draggedVisibleId, setDraggedVisibleId] = useState(null);
  const [dropTargetVisibleId, setDropTargetVisibleId] = useState(null);
  const columnsById = new Map(getAuditColumnOptions().map((column) => [column.id, column]));

  function selectVisibleColumn(id) {
    setSelectedVisibleId(id);
    setSelectedHiddenId(null);
  }

  function selectHiddenColumn(id) {
    setSelectedHiddenId(id);
    setSelectedVisibleId(null);
  }

  function moveToVisible() {
    if (!selectedHiddenId) return;
    setLayout((current) => ({
      visibleIds: [...current.visibleIds, selectedHiddenId],
      hiddenIds: current.hiddenIds.filter((id) => id !== selectedHiddenId),
    }));
    setSelectedHiddenId(null);
  }

  function moveToHidden() {
    if (!selectedVisibleId || selectedVisibleId === REQUIRED_AUDIT_COLUMN_ID) return;
    setLayout((current) => ({
      visibleIds: current.visibleIds.filter((id) => id !== selectedVisibleId),
      hiddenIds: [...current.hiddenIds, selectedVisibleId],
    }));
    setSelectedVisibleId(null);
  }

  function moveVisible(direction) {
    if (!selectedVisibleId || selectedVisibleId === REQUIRED_AUDIT_COLUMN_ID) return;
    setLayout((current) => {
      const currentIndex = current.visibleIds.indexOf(selectedVisibleId);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 1 || targetIndex < 1 || targetIndex >= current.visibleIds.length) {
        return current;
      }

      const visibleIds = [...current.visibleIds];
      [visibleIds[currentIndex], visibleIds[targetIndex]] = [
        visibleIds[targetIndex],
        visibleIds[currentIndex],
      ];
      return { ...current, visibleIds };
    });
  }

  function handleVisibleDragStart(event, id) {
    if (id === REQUIRED_AUDIT_COLUMN_ID) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    setDraggedVisibleId(id);
    setDropTargetVisibleId(null);
  }

  function handleVisibleDragOver(event, id) {
    const draggedId = draggedVisibleId || event.dataTransfer?.getData("text/plain");
    if (
      !draggedId ||
      draggedId === id ||
      draggedId === REQUIRED_AUDIT_COLUMN_ID ||
      id === REQUIRED_AUDIT_COLUMN_ID
    ) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropTargetVisibleId(id);
  }

  function handleVisibleDrop(event, targetId) {
    const draggedId = draggedVisibleId || event.dataTransfer?.getData("text/plain");
    if (
      !draggedId ||
      draggedId === targetId ||
      draggedId === REQUIRED_AUDIT_COLUMN_ID ||
      targetId === REQUIRED_AUDIT_COLUMN_ID
    ) {
      return;
    }

    event.preventDefault();
    setLayout((current) => {
      const sourceIndex = current.visibleIds.indexOf(draggedId);
      const targetIndex = current.visibleIds.indexOf(targetId);
      if (sourceIndex < 1 || targetIndex < 1) return current;

      const visibleIds = [...current.visibleIds];
      visibleIds.splice(sourceIndex, 1);
      visibleIds.splice(targetIndex, 0, draggedId);
      return { ...current, visibleIds };
    });
    setSelectedVisibleId(draggedId);
    setDraggedVisibleId(null);
    setDropTargetVisibleId(null);
  }

  function clearVisibleDrag() {
    setDraggedVisibleId(null);
    setDropTargetVisibleId(null);
  }

  function applyLayout() {
    onApply({
      columnOrder: [...layout.visibleIds, ...layout.hiddenIds],
      visibleColumnIds: layout.visibleIds,
      columnWidths: draftColumnWidths,
    });
  }

  function getLayoutDraft() {
    return {
      columnOrder: [...layout.visibleIds, ...layout.hiddenIds],
      visibleColumnIds: layout.visibleIds,
      columnWidths: draftColumnWidths,
    };
  }

  function handlePreferenceActivated(nextLayout, nextOrigin) {
    setLayout(createLayout(nextLayout.columnOrder, nextLayout.visibleColumnIds));
    setDraftColumnWidths(nextLayout.columnWidths);
    onPreferenceActivated(nextLayout, nextOrigin);
  }

  function renderOptions(ids, selectedId, onSelect, listLabel, canReorder = false) {
    return (
      <div className="audit-column-list" role="listbox" aria-label={listLabel}>
        {ids.map((id) => {
          const column = columnsById.get(id);
          const isSelected = selectedId === id;
          const canDrag = canReorder && id !== REQUIRED_AUDIT_COLUMN_ID;
          const classNames = [
            "audit-column-option",
            isSelected && "is-selected",
            draggedVisibleId === id && "is-dragging",
            dropTargetVisibleId === id && "is-drop-target",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={id}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={classNames}
              draggable={canDrag}
              title={canDrag ? `${column?.label ?? id} — arraste para reordenar` : column?.label}
              onClick={() => onSelect(id)}
              onDragStart={canDrag ? (event) => handleVisibleDragStart(event, id) : undefined}
              onDragOver={canReorder ? (event) => handleVisibleDragOver(event, id) : undefined}
              onDrop={canReorder ? (event) => handleVisibleDrop(event, id) : undefined}
              onDragEnd={canReorder ? clearVisibleDrag : undefined}
            >
              <span>{column?.label ?? id}</span>
              {id === REQUIRED_AUDIT_COLUMN_ID && <small>Fixa</small>}
            </button>
          );
        })}
        {ids.length === 0 && <p className="audit-column-list-empty">Nenhuma coluna</p>}
      </div>
    );
  }

  const selectedVisibleIndex = layout.visibleIds.indexOf(selectedVisibleId);

  return (
    <AppDialog
      title="Organizar colunas"
      className="audit-column-layout-dialog"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" onClick={applyLayout}>
            Aplicar
          </button>
        </>
      }
    >
      <AuditColumnPreferenceControls
        origin={origin}
        initialError={preferenceLoadError}
        getLayout={getLayoutDraft}
        onPreferenceActivated={handlePreferenceActivated}
      />
      <div className="audit-column-layout-content">
        <section className="audit-column-list-section">
          <h3>Colunas ocultas ({layout.hiddenIds.length})</h3>
          {renderOptions(layout.hiddenIds, selectedHiddenId, selectHiddenColumn, "Colunas ocultas")}
        </section>

        <div className="audit-column-layout-controls" aria-label="Ações de organização">
          <button
            type="button"
            onClick={moveToVisible}
            disabled={!selectedHiddenId}
            aria-label="Mostrar coluna"
            title="Mostrar coluna"
          >
            →
          </button>
          <button
            type="button"
            onClick={moveToHidden}
            disabled={!selectedVisibleId || selectedVisibleId === REQUIRED_AUDIT_COLUMN_ID}
            aria-label="Ocultar coluna"
            title="Ocultar coluna"
          >
            ←
          </button>
          <span className="audit-column-control-spacer" />
          <button
            type="button"
            onClick={() => moveVisible(-1)}
            disabled={selectedVisibleIndex <= 1}
            aria-label="Mover coluna para cima"
            title="Mover para cima"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => moveVisible(1)}
            disabled={
              selectedVisibleIndex < 1 || selectedVisibleIndex >= layout.visibleIds.length - 1
            }
            aria-label="Mover coluna para baixo"
            title="Mover para baixo"
          >
            ↓
          </button>
        </div>

        <section className="audit-column-list-section">
          <h3>Colunas visíveis ({layout.visibleIds.length})</h3>
          {renderOptions(
            layout.visibleIds,
            selectedVisibleId,
            selectVisibleColumn,
            "Colunas visíveis",
            true,
          )}
        </section>
      </div>
      <p className="audit-column-layout-note">Status permanece visível e em primeiro lugar.</p>
    </AppDialog>
  );
}

export default AuditColumnLayoutDialog;
