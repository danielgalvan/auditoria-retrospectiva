import { useEffect, useState } from "react";

import useAuditColumnResizing from "../../../auditTable/preferences/layout/useAuditColumnResizing";
import {
  BILLING_ITEM_COLUMNS,
  BILLING_ITEMS_MIN_COLUMN_WIDTH,
  getBillingItemColumnsInOrder,
  REQUIRED_BILLING_ITEMS_COLUMN_ID,
} from "./billingItemColumns";
import BillingItemRow from "./BillingItemRow";
import useBillingItemsColumnDrag from "./preferences/useBillingItemsColumnDrag";

function BillingItemsTable({
  table,
  error,
  auditNumber,
  onOpenOccurrences,
  onOpenAccountOpinions,
}) {
  const [openSortColumnId, setOpenSortColumnId] = useState(null);
  const { setContainerRef, setTableRef } = table;
  const {
    columnOrder,
    columnWidths,
    setColumnOrder,
    setColumnWidth,
    preferencesDisabled = false,
  } = table;
  const startColumnResize = useAuditColumnResizing(setColumnWidth || (() => {}));
  const columns = getBillingItemColumnsInOrder(columnOrder);
  const columnDrag = useBillingItemsColumnDrag({
    columns,
    setColumnOrder,
    preferencesDisabled,
  });
  const tableWidth = columns.reduce(
    (total, column) => total + (columnWidths[column.id] || column.width),
    0,
  );
  const minTableWidth = columns.length * BILLING_ITEMS_MIN_COLUMN_WIDTH;

  useEffect(() => {
    if (!openSortColumnId) return undefined;

    function closeSortMenu(event) {
      if (!event.target.closest?.(".billing-items-sort-control")) setOpenSortColumnId(null);
    }

    document.addEventListener("pointerdown", closeSortMenu);
    return () => document.removeEventListener("pointerdown", closeSortMenu);
  }, [openSortColumnId]);

  return (
    <div
      ref={setContainerRef}
      className="billing-items-table-container"
      onScroll={table.syncTableScroll}
    >
      <table
        ref={setTableRef}
        className="billing-items-table"
        style={{ width: `${tableWidth}px`, minWidth: `max(100%, ${minTableWidth}px)` }}
      >
        <colgroup>
          {columns.map((column) => (
            <col
              key={column.id}
              data-column-id={column.id}
              style={{ width: `${columnWidths[column.id] || column.width}px` }}
            />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                data-column-id={column.id}
                className={[
                  columnDrag.draggedColumnId === column.id && "is-column-dragging",
                  columnDrag.dropTargetColumnId === column.id && "is-column-drop-target",
                  openSortColumnId === column.id && "is-sort-menu-open",
                  table.sortColumnId === column.id && "is-sorted-column",
                ]
                  .filter(Boolean)
                  .join(" ")}
                title={column.title || column.label}
                aria-sort={
                  table.sortColumnId === column.id
                    ? table.sortDirection === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
                draggable={!preferencesDisabled && column.id !== REQUIRED_BILLING_ITEMS_COLUMN_ID}
                onDragStart={(event) => columnDrag.handleColumnDragStart(event, column.id)}
                onDragOver={(event) => columnDrag.handleColumnDragOver(event, column.id)}
                onDrop={(event) => columnDrag.handleColumnDrop(event, column.id)}
                onDragEnd={columnDrag.clearColumnDrag}
                style={{
                  width: `${columnWidths[column.id] || column.width}px`,
                  minWidth: `${column.minWidth || BILLING_ITEMS_MIN_COLUMN_WIDTH}px`,
                }}
              >
                <span className="billing-items-header-label">{column.label}</span>
                <div
                  className="billing-items-sort-control"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    type="button"
                    className="billing-items-sort-trigger"
                    aria-label={`Ordenar coluna ${column.label}`}
                    disabled={preferencesDisabled}
                    aria-haspopup="menu"
                    aria-expanded={openSortColumnId === column.id}
                    title={`Ordenar ${column.label}`}
                    onClick={() =>
                      setOpenSortColumnId((current) => (current === column.id ? null : column.id))
                    }
                  >
                    {table.sortColumnId === column.id
                      ? table.sortDirection === "asc"
                        ? "↑"
                        : "↓"
                      : "↕"}
                  </button>
                  {openSortColumnId === column.id && (
                    <div
                      className="billing-items-sort-menu"
                      role="menu"
                      aria-label={`Ordenar ${column.label}`}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          table.setSort(column.id, "asc");
                          setOpenSortColumnId(null);
                        }}
                      >
                        <span aria-hidden="true">↑</span> Ordenar crescente
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          table.setSort(column.id, "desc");
                          setOpenSortColumnId(null);
                        }}
                      >
                        <span aria-hidden="true">↓</span> Ordenar decrescente
                      </button>
                      {table.sortColumnId === column.id && (
                        <button
                          type="button"
                          role="menuitem"
                          className="billing-items-sort-clear"
                          onClick={() => {
                            table.clearSort();
                            setOpenSortColumnId(null);
                          }}
                        >
                          Remover ordenação
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="billing-items-column-resize-handle"
                  aria-label={`Redimensionar coluna ${column.label}`}
                  title={`Arraste para ajustar a largura de ${column.label}`}
                  disabled={preferencesDisabled}
                  onPointerDown={(event) =>
                    startColumnResize(
                      event,
                      column.id,
                      columnWidths[column.id] || column.width,
                      column.minWidth || BILLING_ITEMS_MIN_COLUMN_WIDTH,
                      columnWidths,
                    )
                  }
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {error ? (
            <tr>
              <td
                colSpan={BILLING_ITEM_COLUMNS.length}
                className="billing-items-feedback"
                role="alert"
              >
                {error}
              </td>
            </tr>
          ) : (
            table.paginatedItems.map((item) => (
              <BillingItemRow
                key={item.number}
                item={item}
                columns={columns}
                selected={item.number === table.selectedItemNumber}
                onSelect={table.selectItem}
                onOpenOccurrences={onOpenOccurrences}
                onOpenAccountOpinions={onOpenAccountOpinions}
                auditNumber={auditNumber}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default BillingItemsTable;
