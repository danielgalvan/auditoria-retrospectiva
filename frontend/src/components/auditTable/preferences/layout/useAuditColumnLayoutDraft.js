import { useState } from "react";

import {
  DEFAULT_AUDIT_COLUMN_ORDER,
  DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  getAuditColumnsInOrder,
  REQUIRED_AUDIT_COLUMN_ID,
} from "../../auditColumns";

function createLayout(columnOrder, visibleColumnIds) {
  const orderedIds = getAuditColumnsInOrder(columnOrder).map(({ id }) => id);
  const requestedVisibleIds = new Set(visibleColumnIds);
  const visibleIds = orderedIds.filter(
    (id) => id === REQUIRED_AUDIT_COLUMN_ID || requestedVisibleIds.has(id),
  );
  const hiddenIds = orderedIds.filter((id) => !visibleIds.includes(id));

  return { visibleIds, hiddenIds };
}

export default function useAuditColumnLayoutDraft({
  columnOrder = DEFAULT_AUDIT_COLUMN_ORDER,
  visibleColumnIds = DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  columnWidths = {},
  onApply,
  onPreferenceActivated,
}) {
  const [layout, setLayout] = useState(() => createLayout(columnOrder, visibleColumnIds));
  const [draftColumnWidths, setDraftColumnWidths] = useState(columnWidths);
  const [selectedVisibleId, setSelectedVisibleId] = useState(null);
  const [selectedHiddenId, setSelectedHiddenId] = useState(null);
  const [draggedVisibleId, setDraggedVisibleId] = useState(null);
  const [dropTargetVisibleId, setDropTargetVisibleId] = useState(null);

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
    clearVisibleDrag();
  }

  function clearVisibleDrag() {
    setDraggedVisibleId(null);
    setDropTargetVisibleId(null);
  }

  function getLayoutDraft() {
    return {
      columnOrder: [...layout.visibleIds, ...layout.hiddenIds],
      visibleColumnIds: layout.visibleIds,
      columnWidths: draftColumnWidths,
    };
  }

  function applyLayout() {
    onApply(getLayoutDraft());
  }

  function handlePreferenceActivated(nextLayout, nextOrigin) {
    setLayout(createLayout(nextLayout.columnOrder, nextLayout.visibleColumnIds));
    setDraftColumnWidths(nextLayout.columnWidths);
    onPreferenceActivated(nextLayout, nextOrigin);
  }

  return {
    layout,
    draftColumnWidths,
    selectedVisibleId,
    selectedHiddenId,
    draggedVisibleId,
    dropTargetVisibleId,
    selectedVisibleIndex: layout.visibleIds.indexOf(selectedVisibleId),
    selectVisibleColumn,
    selectHiddenColumn,
    moveToVisible,
    moveToHidden,
    moveVisible,
    handleVisibleDragStart,
    handleVisibleDragOver,
    handleVisibleDrop,
    clearVisibleDrag,
    applyLayout,
    getLayoutDraft,
    handlePreferenceActivated,
  };
}
