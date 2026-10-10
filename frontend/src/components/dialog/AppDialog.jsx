import { useId } from "react";

import "./AppDialog.css";

function AppDialog({
  title,
  children,
  footer,
  className = "",
  backdropClassName = "",
  dialogRole = "dialog",
  onClose,
  onBackdropClick,
  closeLabel = "Fechar diálogo",
}) {
  const titleId = useId();

  return (
    <div
      className={`app-dialog-backdrop ${backdropClassName}`.trim()}
      role="presentation"
      onMouseDown={onBackdropClick}
    >
      <section
        className={`app-dialog ${className}`.trim()}
        role={dialogRole}
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="app-dialog-header">
          <h2 id={titleId}>{title}</h2>
          {onClose && (
            <button
              type="button"
              className="app-dialog-close"
              aria-label={closeLabel}
              onClick={onClose}
            >
              ×
            </button>
          )}
        </header>
        <div className="app-dialog-content">{children}</div>
        {footer && <footer className="app-dialog-footer">{footer}</footer>}
      </section>
    </div>
  );
}

export default AppDialog;
