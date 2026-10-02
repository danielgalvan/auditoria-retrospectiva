import { useRef } from "react";
import {
  DEFAULT_AUDIT_COLUMN_ORDER,
  DEFAULT_VISIBLE_AUDIT_COLUMN_IDS,
  getVisibleAuditColumns,
  REQUIRED_AUDIT_COLUMN_ID,
} from "../auditColumns";
import useAuditColumnResizing, { MIN_AUDIT_COLUMN_WIDTH } from "../useAuditColumnResizing";
import useAuditTableColumnReordering from "./useAuditTableColumnReordering";
import useAuditTableScrollbar from "./useAuditTableScrollbar";

import "./AuditTableData.css";

function AuditTableData({
  audits,
  selectedAuditNumber,
  onAuditSelect,
  onAuditDoubleClick,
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
  const fixedTableWidth = hasFixedColumnWidths
    ? columns.reduce((total, column) => total + Number(columnWidths[column.id]), 0)
    : undefined;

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
    <>
      <div ref={containerRef} className="audit-table-container" onScroll={syncTableScroll}>
        <table
          ref={tableRef}
          className={`audit-table${hasFixedColumnWidths ? " audit-table-fixed-layout" : ""}`}
          style={fixedTableWidth ? { width: `${fixedTableWidth}px` } : undefined}
        >
          <colgroup>
            {columns.map((column) => {
              const requestedWidth = Number(columnWidths[column.id]);
              const width =
                Number.isFinite(requestedWidth) && requestedWidth > 0
                  ? requestedWidth
                  : column.defaultWidth;
              return <col key={column.id} style={width ? { width: `${width}px` } : undefined} />;
            })}
          </colgroup>
          <thead>
            <tr>
              {columns.map((column) => {
                const width = Number(columnWidths[column.id]) || column.defaultWidth;
                const minWidth = column.minWidth || MIN_AUDIT_COLUMN_WIDTH;
                const sortCriterion = sortCriteriaByColumnId.get(column.id);
                const sortDirectionLabel =
                  sortCriterion?.direction === "desc" ? "decrescente" : "crescente";
                const headerClassName = [
                  column.headerClassName,
                  sortCriterion && "is-sorted-column",
                  draggedColumnId === column.id && "is-column-dragging",
                  dropTargetColumnId === column.id && "is-column-drop-target",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <th
                    key={column.id}
                    data-column-id={column.id}
                    className={headerClassName || undefined}
                    title={
                      sortCriterion
                        ? `${column.title} — prioridade ${sortCriterion.index + 1}, ordem ${sortDirectionLabel}`
                        : column.title
                    }
                    aria-sort={
                      sortCriterion?.index === 0
                        ? sortCriterion.direction === "desc"
                          ? "descending"
                          : "ascending"
                        : undefined
                    }
                    style={width ? { width: `${width}px`, minWidth: `${minWidth}px` } : undefined}
                    draggable={column.id !== REQUIRED_AUDIT_COLUMN_ID}
                    onDragStart={(event) => handleColumnDragStart(event, column.id)}
                    onDragOver={(event) => handleColumnDragOver(event, column.id)}
                    onDrop={(event) => handleColumnDrop(event, column.id)}
                    onDragEnd={clearColumnDrag}
                  >
                    <span className="audit-table-header-content">
                      <span className="audit-table-header-label">{column.label}</span>
                      {sortCriterion && (
                        <span
                          className="audit-table-sort-indicator"
                          role="img"
                          aria-label={`Prioridade ${sortCriterion.index + 1}, ${sortDirectionLabel}`}
                        >
                          <span>{sortCriterion.index + 1}</span>
                          <span aria-hidden="true">
                            {sortCriterion.direction === "desc" ? "↓" : "↑"}
                          </span>
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      className="audit-column-resize-handle"
                      aria-label={`Redimensionar coluna ${column.label}`}
                      title={`Arraste para ajustar a largura de ${column.label}`}
                      onPointerDown={(event) =>
                        handleColumnResizeStart(event, column, width, minWidth)
                      }
                    />
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {audits.map((audit) => {
              const isSelected = audit.nrSeqAnalise === selectedAuditNumber;

              return (
                <tr
                  key={audit.nrSeqAnalise}
                  className={`audit-table-row${isSelected ? " is-selected" : ""}`}
                  onClick={() => onAuditSelect(audit)}
                  onDoubleClick={() => interactive && onAuditDoubleClick(audit)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onAuditSelect(audit);
                    }
                  }}
                  tabIndex={0}
                  aria-selected={isSelected}
                  title={interactive ? `Abrir auditoria ${audit.nrSeqAnalise}` : undefined}
                >
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={column.cellClassName}
                      title={column.getCellTitle?.(audit)}
                    >
                      {column.renderCell(audit)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {audits.length > 0 && scrollbar.visible && (
        <div
          ref={fixedScrollbarRef}
          className="audit-table-fixed-scrollbar"
          style={{
            left: scrollbar.left,
            right: scrollbar.right,
            bottom: scrollbar.bottom,
          }}
          onScroll={syncFixedScrollbar}
          aria-label="Rolagem horizontal da tabela"
          tabIndex={0}
        >
          <div style={{ width: scrollbar.contentWidth }} />
        </div>
      )}
    </>
  );
}

export default AuditTableData;
