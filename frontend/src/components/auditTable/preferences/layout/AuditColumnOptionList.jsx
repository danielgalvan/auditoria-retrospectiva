import { getAuditColumnOptions, REQUIRED_AUDIT_COLUMN_ID } from "../../auditColumns";

const columnsById = new Map(getAuditColumnOptions().map((column) => [column.id, column]));

function AuditColumnOptionList({
  ids,
  selectedId,
  onSelect,
  listLabel,
  canReorder = false,
  draggedId,
  dropTargetId,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) {
  return (
    <div className="audit-column-list" role="listbox" aria-label={listLabel}>
      {ids.map((id) => {
        const column = columnsById.get(id);
        const isSelected = selectedId === id;
        const canDrag = canReorder && id !== REQUIRED_AUDIT_COLUMN_ID;
        const classNames = [
          "audit-column-option",
          isSelected && "is-selected",
          draggedId === id && "is-dragging",
          dropTargetId === id && "is-drop-target",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <button
            key={id}
            type="button"
            role="option"
            aria-selected={isSelected}
            className={classNames}
            draggable={canDrag}
            title={canDrag ? `${column?.label ?? id} — arraste para reordenar` : column?.label}
            onClick={() => onSelect(id)}
            onDragStart={canDrag ? (event) => onDragStart(event, id) : undefined}
            onDragOver={canReorder ? (event) => onDragOver(event, id) : undefined}
            onDrop={canReorder ? (event) => onDrop(event, id) : undefined}
            onDragEnd={canReorder ? onDragEnd : undefined}
          >
            <span>{column?.label ?? id}</span>
            {id === REQUIRED_AUDIT_COLUMN_ID && <small>Fixa</small>}
          </button>
        );
      })}
      {ids.length === 0 && <p className="audit-column-list-empty">Nenhuma coluna</p>}
    </div>
  );
}

export default AuditColumnOptionList;
