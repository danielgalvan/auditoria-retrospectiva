import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { formatDateTime } from "../../../utils/dateTime";
import useAuditColumnResizing, {
  MIN_AUDIT_COLUMN_WIDTH,
} from "../../auditTable/useAuditColumnResizing";
import useAuditTableColumnReordering from "../../auditTable/auditTableData/useAuditTableColumnReordering";
import AppDialog from "../../dialog/AppDialog";
import { getAuditGroupDetails } from "../../../services/auditGroupDetailsService";
import "./AuditGroupDetailsDialog.css";

const COLUMNS = [
  { key: "groupName", label: "Grupo", width: 250 },
  { key: "analysisTime", label: "Tempo análise", width: 110 },
  { key: "orderSequence", label: "Ordem", width: 80 },
  { key: "releaseDate", label: "Data liberação", format: formatDateTime, width: 135 },
  { key: "currentAuditor", label: "Auditor atual", width: 170 },
  { key: "observation", label: "Observação", width: 240 },
  { key: "auditorTime", label: "Tempo auditor", width: 120 },
  { key: "forwardedBy", label: "Usuário que encaminhou", width: 190 },
  { key: "forwardedToGroup", label: "Grupo encaminhamento", width: 250 },
  { key: "forwardedAt", label: "Encaminhamento", format: formatDateTime, width: 140 },
  { key: "actionOrigin", label: "Origem ação", width: 180 },
];

function AuditGroupDetailsDialog({ auditNumber, onClose }) {
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [columnOrder, setColumnOrder] = useState(() => COLUMNS.map(({ key }) => key));
  const [columnWidths, setColumnWidths] = useState({});
  const [availableTableWidth, setAvailableTableWidth] = useState(0);
  const tableWrapRef = useRef(null);
  const columns = useMemo(() => getColumnsInOrder(columnOrder), [columnOrder]);
  const {
    draggedColumnId,
    dropTargetColumnId,
    handleColumnDragStart,
    handleColumnDragOver,
    handleColumnDrop,
    clearColumnDrag,
  } = useAuditTableColumnReordering(
    columns.map(({ key }) => ({ id: key })),
    setColumnOrder,
    null,
  );
  const startColumnResize = useAuditColumnResizing((columnId, width) => {
    setColumnWidths((current) => ({ ...current, [columnId]: width }));
  });
  const resolvedColumnWidths = getResponsiveColumnWidths(
    columns,
    columnWidths,
    availableTableWidth,
  );
  const tableWidth = columns.reduce((total, column) => total + resolvedColumnWidths[column.key], 0);

  useLayoutEffect(() => {
    const container = tableWrapRef.current;
    if (!container) return undefined;

    const updateAvailableWidth = () => setAvailableTableWidth(container.clientWidth);
    updateAvailableWidth();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateAvailableWidth);
      observer.observe(container);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateAvailableWidth);
    return () => window.removeEventListener("resize", updateAvailableWidth);
  }, [error, isLoading, rows.length]);

  useEffect(() => {
    let active = true;

    getAuditGroupDetails(auditNumber)
      .then((result) => {
        if (active) setRows(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Não foi possível carregar os detalhes.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [auditNumber]);

  return (
    <AppDialog
      title={`Detalhes dos grupos — análise nº ${auditNumber}`}
      className="audit-group-details-dialog"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {isLoading ? (
        <p role="status">Carregando detalhes dos grupos...</p>
      ) : error ? (
        <p className="audit-group-details-error" role="alert">
          {error}
        </p>
      ) : rows.length === 0 ? (
        <p role="status">Nenhum registro de grupo encontrado para esta análise.</p>
      ) : (
        <div ref={tableWrapRef} className="audit-group-details-table-wrap">
          <table className="audit-group-details-table" style={{ width: `${tableWidth}px` }}>
            <colgroup>
              {columns.map((column) => (
                <col key={column.key} style={{ width: `${resolvedColumnWidths[column.key]}px` }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    title={column.label}
                    className={[
                      draggedColumnId === column.key && "is-column-dragging",
                      dropTargetColumnId === column.key && "is-column-drop-target",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    draggable
                    onDragStart={(event) => handleColumnDragStart(event, column.key)}
                    onDragOver={(event) => handleColumnDragOver(event, column.key)}
                    onDrop={(event) => handleColumnDrop(event, column.key)}
                    onDragEnd={clearColumnDrag}
                    style={{
                      width: `${resolvedColumnWidths[column.key]}px`,
                      minWidth: `${MIN_AUDIT_COLUMN_WIDTH}px`,
                    }}
                  >
                    {column.label}
                    <button
                      type="button"
                      className="audit-column-resize-handle"
                      aria-label={`Redimensionar coluna ${column.label}`}
                      title={`Arraste para ajustar a largura de ${column.label}`}
                      onPointerDown={(event) =>
                        startColumnResize(
                          event,
                          column.key,
                          resolvedColumnWidths[column.key],
                          MIN_AUDIT_COLUMN_WIDTH,
                          resolvedColumnWidths,
                        )
                      }
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.sequence ?? `${row.groupSequence}-${index}`}>
                  {columns.map((column) => {
                    const rawValue = row[column.key];
                    const value = column.format
                      ? column.format(rawValue)
                      : rawValue == null || rawValue === ""
                        ? "—"
                        : String(rawValue).trim();
                    return (
                      <td key={column.key} title={value}>
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppDialog>
  );
}

function getColumnsInOrder(columnOrder) {
  const columnsByKey = new Map(COLUMNS.map((column) => [column.key, column]));
  const requestedOrder = Array.isArray(columnOrder) ? columnOrder : [];
  const orderedKeys = [...new Set([...requestedOrder, ...COLUMNS.map(({ key }) => key)])];
  return orderedKeys.map((key) => columnsByKey.get(key)).filter(Boolean);
}

function getResponsiveColumnWidths(columns, savedWidths, availableWidth) {
  const widths = {};
  const flexibleColumns = [];
  let fixedWidth = 0;

  columns.forEach((column) => {
    const savedWidth = Number(savedWidths[column.key]);
    if (Number.isFinite(savedWidth) && savedWidth > 0) {
      widths[column.key] = savedWidth;
      fixedWidth += savedWidth;
    } else {
      flexibleColumns.push(column);
    }
  });

  if (flexibleColumns.length === 0) return widths;

  const defaultFlexibleWidth = flexibleColumns.reduce((total, column) => total + column.width, 0);
  let unallocatedWidth = Math.max(
    flexibleColumns.length * MIN_AUDIT_COLUMN_WIDTH,
    availableWidth > 0 ? availableWidth - fixedWidth : defaultFlexibleWidth,
  );
  let unallocatedColumns = [...flexibleColumns];

  while (unallocatedColumns.length > 0) {
    const weightTotal = unallocatedColumns.reduce((total, column) => total + column.width, 0);
    const tooNarrowColumns = unallocatedColumns.filter(
      (column) => (unallocatedWidth * column.width) / weightTotal < MIN_AUDIT_COLUMN_WIDTH,
    );

    if (tooNarrowColumns.length === 0) {
      const allocationWidth = unallocatedWidth;
      let allocatedWidth = 0;
      unallocatedColumns.forEach((column, index) => {
        const width =
          index === unallocatedColumns.length - 1
            ? allocationWidth - allocatedWidth
            : Math.floor((allocationWidth * column.width) / weightTotal);
        widths[column.key] = width;
        allocatedWidth += width;
      });
      break;
    }

    tooNarrowColumns.forEach((column) => {
      widths[column.key] = MIN_AUDIT_COLUMN_WIDTH;
      unallocatedWidth -= MIN_AUDIT_COLUMN_WIDTH;
    });
    const tooNarrowKeys = new Set(tooNarrowColumns.map(({ key }) => key));
    unallocatedColumns = unallocatedColumns.filter(({ key }) => !tooNarrowKeys.has(key));
  }

  return widths;
}

export default AuditGroupDetailsDialog;
