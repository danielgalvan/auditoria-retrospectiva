import { useState } from "react";

import { REQUIRED_AUDIT_COLUMN_ID } from "../auditColumns";

export default function useAuditTableColumnReordering(
  columns,
  onColumnOrderChange,
  requiredColumnId = REQUIRED_AUDIT_COLUMN_ID,
) {
  const [draggedColumnId, setDraggedColumnId] = useState(null);
  const [dropTargetColumnId, setDropTargetColumnId] = useState(null);

  function handleColumnDragStart(event, columnId) {
    if (
      (requiredColumnId && columnId === requiredColumnId) ||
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
      (requiredColumnId && sourceId === requiredColumnId) ||
      (requiredColumnId && columnId === requiredColumnId)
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
      (requiredColumnId && sourceId === requiredColumnId) ||
      (requiredColumnId && targetId === requiredColumnId)
    ) {
      return;
    }

    event.preventDefault();
    const orderedIds = columns.map(({ id }) => id);
    const sourceIndex = orderedIds.indexOf(sourceId);
    const targetIndex = orderedIds.indexOf(targetId);
    const firstMovableIndex = requiredColumnId ? 1 : 0;
    if (sourceIndex < firstMovableIndex || targetIndex < firstMovableIndex) return;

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
