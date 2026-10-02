import { useState } from "react";

import { REQUIRED_AUDIT_COLUMN_ID } from "../auditColumns";

export default function useAuditTableColumnReordering(columns, onColumnOrderChange) {
  const [draggedColumnId, setDraggedColumnId] = useState(null);
  const [dropTargetColumnId, setDropTargetColumnId] = useState(null);

  function handleColumnDragStart(event, columnId) {
    if (
      columnId === REQUIRED_AUDIT_COLUMN_ID ||
      event.target.closest?.(".audit-column-resize-handle")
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
      !sourceId ||
      sourceId === columnId ||
      sourceId === REQUIRED_AUDIT_COLUMN_ID ||
      columnId === REQUIRED_AUDIT_COLUMN_ID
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
      !sourceId ||
      sourceId === targetId ||
      sourceId === REQUIRED_AUDIT_COLUMN_ID ||
      targetId === REQUIRED_AUDIT_COLUMN_ID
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
    onColumnOrderChange(orderedIds);
    setDraggedColumnId(null);
    setDropTargetColumnId(null);
  }

  function clearColumnDrag() {
    setDraggedColumnId(null);
    setDropTargetColumnId(null);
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
