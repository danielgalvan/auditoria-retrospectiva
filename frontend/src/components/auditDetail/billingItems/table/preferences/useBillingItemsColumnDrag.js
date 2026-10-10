import { useState } from "react";

import { REQUIRED_BILLING_ITEMS_COLUMN_ID } from "../billingItemColumns";

export default function useBillingItemsColumnDrag({
  columns,
  setColumnOrder,
  preferencesDisabled,
}) {
  const [draggedColumnId, setDraggedColumnId] = useState(null);
  const [dropTargetColumnId, setDropTargetColumnId] = useState(null);

  function clearColumnDrag() {
    setDraggedColumnId(null);
    setDropTargetColumnId(null);
  }

  function handleColumnDragStart(event, columnId) {
    if (
      preferencesDisabled ||
      columnId === REQUIRED_BILLING_ITEMS_COLUMN_ID ||
      event.target.closest?.(".billing-items-column-resize-handle, .billing-items-sort-control")
    ) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", columnId);
    setDraggedColumnId(columnId);
    setDropTargetColumnId(null);
  }

  function handleColumnDragOver(event, columnId) {
    const sourceId = draggedColumnId || event.dataTransfer?.getData("text/plain");
    if (
      preferencesDisabled ||
      !sourceId ||
      sourceId === columnId ||
      sourceId === REQUIRED_BILLING_ITEMS_COLUMN_ID ||
      columnId === REQUIRED_BILLING_ITEMS_COLUMN_ID
    ) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropTargetColumnId(columnId);
  }

  function handleColumnDrop(event, targetId) {
    const sourceId = draggedColumnId || event.dataTransfer?.getData("text/plain");
    if (
      preferencesDisabled ||
      !sourceId ||
      sourceId === targetId ||
      sourceId === REQUIRED_BILLING_ITEMS_COLUMN_ID ||
      targetId === REQUIRED_BILLING_ITEMS_COLUMN_ID
    ) {
      return;
    }

    event.preventDefault();
    const orderedIds = columns.map(({ id }) => id);
    const sourceIndex = orderedIds.indexOf(sourceId);
    const targetIndex = orderedIds.indexOf(targetId);
    if (sourceIndex < 1 || targetIndex < 1) return;

    orderedIds.splice(sourceIndex, 1);
    orderedIds.splice(targetIndex, 0, sourceId);
    setColumnOrder(orderedIds);
    clearColumnDrag();
  }

  return {
    draggedColumnId,
    dropTargetColumnId,
    handleColumnDragStart,
    handleColumnDragOver,
    handleColumnDrop,
    clearColumnDrag,
  };
}
