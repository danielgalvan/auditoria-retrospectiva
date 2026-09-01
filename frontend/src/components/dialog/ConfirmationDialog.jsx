import AppDialog from "./AppDialog";
import "./ConfirmationDialog.css";

function ConfirmationDialog({
  title = "Confirmação",
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Sim",
  cancelLabel = "Não",
  isConfirming = false,
}) {
  return (
    <AppDialog
      title={title}
      className="confirmation-dialog"
      footer={(
        <>
          <button
            className="confirmation-dialog-cancel"
            type="button"
            disabled={isConfirming}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button type="button" disabled={isConfirming} onClick={onConfirm}>
            {isConfirming ? "Processando..." : confirmLabel}
          </button>
        </>
      )}
    >
      <p>{message}</p>
    </AppDialog>
  );
}

export default ConfirmationDialog;
