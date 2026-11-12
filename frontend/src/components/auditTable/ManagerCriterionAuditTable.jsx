import { useEffect, useMemo, useState } from "react";

import useAuditTableColumnReordering from "./auditTableData/useAuditTableColumnReordering";
import {
  getCriterionColumns,
  renderCriterionCell,
  sortCriterionAudits,
} from "./managerCriterionTableUtils";

function ManagerCriterionAuditTable({
  audits,
  criterionType,
  valueType,
  selectedAuditNumbers,
  onAuditSelectionToggle,
}) {
  const columns = useMemo(
    () => getCriterionColumns(criterionType, valueType),
    [criterionType, valueType],
  );
  const [columnOrder, setColumnOrder] = useState(() => columns.map(({ id }) => id));
  const [sortColumnId, setSortColumnId] = useState(null);
  const [sortDirection, setSortDirection] = useState(null);
  const [openSortColumnId, setOpenSortColumnId] = useState(null);
  const columnsById = new Map(columns.map((column) => [column.id, column]));
  const orderedColumnIds = [
    ...columnOrder.filter((id) => columnsById.has(id)),
    ...columns.map(({ id }) => id).filter((id) => !columnOrder.includes(id)),
  ];
  const visibleColumns = orderedColumnIds.map((id) => columnsById.get(id));
  const columnDrag = useAuditTableColumnReordering(visibleColumns, setColumnOrder);
  const sortedAudits = useMemo(
    () =>
      sortCriterionAudits(
        audits,
        columns,
        sortColumnId ? [{ columnId: sortColumnId, direction: sortDirection }] : [],
      ),
    [audits, columns, sortColumnId, sortDirection],
  );

  function handleColumnDragStart(event, columnId) {
    if (event.target.closest?.(".manager-criterion-sort-control")) {
      event.preventDefault();
      return;
    }
    columnDrag.handleColumnDragStart(event, columnId);
  }

  useEffect(() => {
    if (!openSortColumnId) return undefined;

    function closeSortMenu(event) {
      if (!event.target.closest?.(".manager-criterion-sort-control")) {
        setOpenSortColumnId(null);
      }
    }

    document.addEventListener("pointerdown", closeSortMenu);
    return () => document.removeEventListener("pointerdown", closeSortMenu);
  }, [openSortColumnId]);

  function setSort(columnId, direction) {
    setSortColumnId(columnId);
    setSortDirection(direction);
    setOpenSortColumnId(null);
  }

  function clearSort() {
    setSortColumnId(null);
    setSortDirection(null);
    setOpenSortColumnId(null);
  }

  return (
    <>
      <div className="manager-criterion-table-scroll">
        <table className="manager-criterion-table">
          <thead>
            <tr>
              <th scope="col">Selecionar</th>
              {visibleColumns.map((column) => {
                const isSortedColumn = sortColumnId === column.id;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    data-column-id={column.id}
                    draggable={column.id !== "status"}
                    onDragStart={(event) => handleColumnDragStart(event, column.id)}
                    onDragOver={(event) => columnDrag.handleColumnDragOver(event, column.id)}
                    onDrop={(event) => columnDrag.handleColumnDrop(event, column.id)}
                    onDragEnd={columnDrag.clearColumnDrag}
                    aria-sort={
                      isSortedColumn
                        ? sortDirection === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    className={[
                      column.isCriterionValue && "manager-criterion-value-column",
                      openSortColumnId === column.id && "is-sort-menu-open",
                      isSortedColumn && "is-sorted-column",
                      columnDrag.draggedColumnId === column.id && "is-column-dragging",
                      columnDrag.dropTargetColumnId === column.id && "is-column-drop-target",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <span className="manager-criterion-header-label">{column.label}</span>
                    <div
                      className="manager-criterion-sort-control"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="manager-criterion-sort-trigger"
                        aria-label={`Ordenar coluna ${column.label}`}
                        aria-haspopup="menu"
                        aria-expanded={openSortColumnId === column.id}
                        title={`Ordenar ${column.label}`}
                        onClick={() =>
                          setOpenSortColumnId((current) =>
                            current === column.id ? null : column.id,
                          )
                        }
                      >
                        {isSortedColumn ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                      {openSortColumnId === column.id && (
                        <div
                          className="manager-criterion-sort-menu"
                          role="menu"
                          aria-label={`Ordenar ${column.label}`}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => setSort(column.id, "asc")}
                          >
                            <span aria-hidden="true">↑</span> Ordenar crescente
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => setSort(column.id, "desc")}
                          >
                            <span aria-hidden="true">↓</span> Ordenar decrescente
                          </button>
                          {isSortedColumn && (
                            <button
                              type="button"
                              role="menuitem"
                              className="manager-criterion-sort-clear"
                              onClick={clearSort}
                            >
                              Remover ordenação
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedAudits.map((audit) => (
              <tr key={audit.auditNumber}>
                <td>
                  <input
                    type="checkbox"
                    checked={selectedAuditNumbers.has(audit.auditNumber)}
                    onChange={() => onAuditSelectionToggle(audit.auditNumber)}
                    aria-label={`Selecionar auditoria ${audit.auditNumber}`}
                  />
                </td>
                {visibleColumns.map((column) => (
                  <td
                    key={column.id}
                    className={[
                      column.id === "status" && "manager-criterion-status",
                      column.sortType === "currency" && "manager-criterion-money",
                      column.isCriterionValue && "manager-criterion-value-column",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    title={column.id === "status" ? audit.status : undefined}
                  >
                    {renderCriterionCell(audit, column)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default ManagerCriterionAuditTable;
