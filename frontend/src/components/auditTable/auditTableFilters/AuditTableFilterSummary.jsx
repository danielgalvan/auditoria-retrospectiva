import { useEffect, useRef } from "react";

function AuditTableFilterSummary({
  activeFilters,
  isDialogOpen,
  onShowAll,
  onClose,
  visible = true,
}) {
  const dialogRef = useRef(null);
  const visibleFilters = activeFilters.slice(0, 3);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (isDialogOpen) dialog.showModal();
    else if (dialog.open) dialog.close();
    const handleClose = () => onClose(false);
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [isDialogOpen, onClose]);

  return (
    <>
      {visible && (
        <div className="filters-summary" aria-live="polite">
          {activeFilters.length > 0 && (
            <>
              <div className="filters-summary-list" aria-label="Filtros selecionados">
                {visibleFilters.map(([label, value]) => (
                  <span className="filter-hint" key={label} title={label + ": " + value}>
                    <strong>{label}:</strong> {value}
                  </span>
                ))}
              </div>
              {activeFilters.length > visibleFilters.length && (
                <button
                  className="filters-summary-more"
                  type="button"
                  onClick={onShowAll}
                  aria-label={"Ver todos os " + activeFilters.length + " filtros selecionados"}
                >
                  …
                </button>
              )}
            </>
          )}
        </div>
      )}
      <dialog
        className="filters-summary-dialog"
        ref={dialogRef}
        aria-labelledby="filters-dialog-title"
      >
        <div className="filters-dialog-header">
          <h2 id="filters-dialog-title">Filtros selecionados</h2>
          <button type="button" onClick={() => onClose(false)} aria-label="Fechar">
            ×
          </button>
        </div>
        <ul>
          {activeFilters.map(([label, value]) => (
            <li key={label}>
              <strong>{label}:</strong> {value}
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}

export default AuditTableFilterSummary;
