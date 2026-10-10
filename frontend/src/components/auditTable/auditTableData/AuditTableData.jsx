import { useEffect, useRef } from "react";
import {
  DEFAULT_AUDIT_COLUMN_ORDER,
  DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  getVisibleAuditColumns,
} from "../auditColumns";
import useAuditColumnResizing, {
  MIN_AUDIT_COLUMN_WIDTH,
} from "../preferences/layout/useAuditColumnResizing";
import useAuditTableColumnReordering from "./useAuditTableColumnReordering";
import useAuditTableScrollbar from "./useAuditTableScrollbar";
import AuditTableDataView from "./AuditTableDataView";

import "./AuditTableData.css";

function AuditTableData({
  audits,
  selectedAuditNumber,
  onAuditSelect,
  onAuditOpen,
  interactive = true,
  columnOrder = DEFAULT_AUDIT_COLUMN_ORDER,
  visibleColumnIds = DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  columnWidths = {},
  sortCriteria = [],
  onColumnWidthChange = () => {},
  onColumnOrderChange = () => {},
}) {
  const containerRef = useRef(null);
  const tableRef = useRef(null);
  const columns = getVisibleAuditColumns(visibleColumnIds, columnOrder);
  const {
    draggedColumnId,
    dropTargetColumnId,
    handleColumnDragStart,
    handleColumnDragOver,
    handleColumnDrop,
    clearColumnDrag,
  } = useAuditTableColumnReordering(columns, onColumnOrderChange);
  const { fixedScrollbarRef, scrollbar, syncTableScroll, syncFixedScrollbar } =
    useAuditTableScrollbar(audits, containerRef, tableRef);
  const startColumnResize = useAuditColumnResizing(onColumnWidthChange);
  const sortCriteriaByColumnId = new Map(
    sortCriteria.map((criterion, index) => [criterion.columnId, { ...criterion, index }]),
  );
  const hasFixedColumnWidths = columns.every((column) => {
    const width = Number(columnWidths[column.id]);
    return Number.isFinite(width) && width > 0;
  });
  const selectedAuditNumberRef = useRef(selectedAuditNumber);
  useEffect(() => {
    selectedAuditNumberRef.current = selectedAuditNumber;
  }, [selectedAuditNumber]);
  const fixedTableWidth = hasFixedColumnWidths
    ? columns.reduce((total, column) => total + Number(columnWidths[column.id]), 0)
    : undefined;

  function handleAuditRowActivation(audit) {
    if (interactive && selectedAuditNumberRef.current === audit.nrSeqAnalise) {
      onAuditOpen(audit);
      return;
    }

    selectedAuditNumberRef.current = audit.nrSeqAnalise;
    onAuditSelect(audit);
  }

  function measureColumnWidths() {
    const headersById = new Map(
      Array.from(tableRef.current?.querySelectorAll("thead th[data-column-id]") ?? []).map(
        (header) => [header.dataset.columnId, header],
      ),
    );

    return Object.fromEntries(
      columns.map((column) => {
        const minWidth = column.minWidth || MIN_AUDIT_COLUMN_WIDTH;
        const header = headersById.get(column.id);
        const measuredWidth = Math.round(header?.getBoundingClientRect().width ?? 0);
        const fallbackWidth = Number(columnWidths[column.id]) || column.defaultWidth || minWidth;

        return [column.id, Math.max(minWidth, measuredWidth > 0 ? measuredWidth : fallbackWidth)];
      }),
    );
  }

  function handleColumnResizeStart(event, column, width, minWidth) {
    const initialColumnWidths = measureColumnWidths();
    startColumnResize(
      event,
      column.id,
      initialColumnWidths[column.id] || width,
      minWidth,
      initialColumnWidths,
    );
  }

  return (
    <AuditTableDataView
      audits={audits}
      selectedAuditNumber={selectedAuditNumber}
      onAuditRowActivation={handleAuditRowActivation}
      interactive={interactive}
      columns={columns}
      columnWidths={columnWidths}
      sortCriteriaByColumnId={sortCriteriaByColumnId}
      hasFixedColumnWidths={hasFixedColumnWidths}
      fixedTableWidth={fixedTableWidth}
      containerRef={containerRef}
      tableRef={tableRef}
      fixedScrollbarRef={fixedScrollbarRef}
      scrollbar={scrollbar}
      syncTableScroll={syncTableScroll}
      syncFixedScrollbar={syncFixedScrollbar}
      draggedColumnId={draggedColumnId}
      dropTargetColumnId={dropTargetColumnId}
      handleColumnDragStart={handleColumnDragStart}
      handleColumnDragOver={handleColumnDragOver}
      handleColumnDrop={handleColumnDrop}
      clearColumnDrag={clearColumnDrag}
      onColumnResizeStart={handleColumnResizeStart}
    />
  );
}

export default AuditTableData;
