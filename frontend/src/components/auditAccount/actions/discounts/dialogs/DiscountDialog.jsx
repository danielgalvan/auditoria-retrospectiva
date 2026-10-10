import AppDialog from "../../../../dialog/AppDialog";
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
  return (
    <AppDialog
      title={title}
      onClose={onClose}
      closeLabel="Fechar"
      className={`discount-app-dialog discount-app-dialog--${variant}`}
      footer={
        <>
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
        </>
      }
    >
      {children}
    </AppDialog>
  );
}

export default DiscountDialog;
