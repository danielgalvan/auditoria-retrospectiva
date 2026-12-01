import AppDialog from "../../components/dialog/AppDialog";

function OccurrenceAttachmentDeleteDialog({ attachment, isDeleting, error, onClose, onConfirm }) {
  if (!attachment) return null;

  return (
    <AppDialog
      title="Excluir anexo?"
      subtitle={`O arquivo “${attachment.displayName || attachment.fileName}” será removido desta ocorrência.`}
      className="occurrence-attachment-editor-dialog"
      onClose={() => !isDeleting && onClose()}
      footer={
        <>
          <button type="button" disabled={isDeleting} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="occurrence-attachment-confirm-delete"
            disabled={isDeleting}
            onClick={onConfirm}
          >
            {isDeleting ? "Excluindo..." : "Excluir anexo"}
          </button>
        </>
      }
    >
      <p>Essa ação exclui o vínculo do anexo no Tasy.</p>
      {error && (
        <p className="occurrence-attachment-editor-error" role="alert">
          {error}
        </p>
      )}
    </AppDialog>
  );
}

export default OccurrenceAttachmentDeleteDialog;
