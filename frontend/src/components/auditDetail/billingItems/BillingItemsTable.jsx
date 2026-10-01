import { useEffect, useState } from "react";

import { isPositiveCurrency } from "../../../utils/currency";
import useAuditColumnResizing from "../../auditTable/useAuditColumnResizing";
import {
  BILLING_ITEM_COLUMNS,
  BILLING_ITEMS_MIN_COLUMN_WIDTH,
  getBillingItemColumnsInOrder,
  REQUIRED_BILLING_ITEMS_COLUMN_ID,
  renderBillingItemCell,
} from "./billingItemColumns";

function BillingItemsTable({ table, error }) {
  const [draggedColumnId, setDraggedColumnId] = useState(null);
  const [dropTargetColumnId, setDropTargetColumnId] = useState(null);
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

  function clearColumnDrag() {
    setDraggedColumnId(null);
    setDropTargetColumnId(null);
  }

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
                  draggedColumnId === column.id && "is-column-dragging",
                  dropTargetColumnId === column.id && "is-column-drop-target",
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
                onDragStart={(event) => handleColumnDragStart(event, column.id)}
                onDragOver={(event) => handleColumnDragOver(event, column.id)}
                onDrop={(event) => handleColumnDrop(event, column.id)}
                onDragEnd={clearColumnDrag}
                style={{
                  width: `${columnWidths[column.id] || column.width}px`,
                  minWidth: `${BILLING_ITEMS_MIN_COLUMN_WIDTH}px`,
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
                      BILLING_ITEMS_MIN_COLUMN_WIDTH,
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
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function BillingItemRow({ item, columns, selected, onSelect }) {
  return (
    <tr
      className={`billing-items-row${selected ? " is-selected" : ""}`}
      onClick={() => onSelect(item.number)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(item.number);
        }
      }}
      tabIndex={0}
      aria-selected={selected}
    >
      {columns.map((column) => (
        <td
          key={column.id}
          data-column-id={column.id}
          className={
            column.kind === "status"
              ? "account-status-cell"
              : column.kind === "discount" && isPositiveCurrency(item[column.accessor])
                ? "discount-value"
                : undefined
          }
        >
          {renderBillingItemCell(column, item)}
        </td>
      ))}
    </tr>
  );
}

export default BillingItemsTable;
