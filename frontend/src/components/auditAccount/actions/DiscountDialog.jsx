import "./DiscountDialog.css";

function DiscountDialog({
  title,
  children,
  onClose,
  onConfirm,
  confirmLabel,
  confirmDisabled,
  variant = "default",
}) {
  const titleId = `discount-dialog-${variant}-title`;
  return (
    <div className="discount-dialog-backdrop" role="presentation">
      <section
        className={`discount-dialog discount-dialog--${variant}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="discount-dialog__header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </header>
        <div className="discount-dialog__content">{children}</div>
        <footer className="discount-dialog__footer">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="discount-dialog__confirm"
            onClick={onConfirm}
            disabled={confirmDisabled}
          >
            {confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}

export default DiscountDialog;
