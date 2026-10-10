import AppDialog from "../../../components/dialog/AppDialog";

function GroupClassificationDeleteDialog({
  classification,
  busySequence,
  error,
  onClose,
  onConfirm,
}) {
  if (!classification) return null;

  return (
    <AppDialog
      title="Excluir classificação"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="group-classification-cancel"
            disabled={busySequence !== null}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="group-classification-confirm-delete"
            disabled={busySequence !== null}
            onClick={onConfirm}
          >
            {busySequence === classification.classificationSequence
              ? "Excluindo..."
              : "Excluir classificação"}
          </button>
        </>
      }
    >
      <p>
        A classificação “{classification.description}” e todas as configurações de papéis dos grupos
        vinculados serão removidas da interface. Os cadastros do Tasy não serão alterados.
      </p>
      {error && (
        <p className="group-classifications-message is-error" role="alert">
          {error}
        </p>
      )}
    </AppDialog>
  );
}

export default GroupClassificationDeleteDialog;
