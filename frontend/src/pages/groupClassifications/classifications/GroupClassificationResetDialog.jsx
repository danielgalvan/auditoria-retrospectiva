import AppDialog from "../../../components/dialog/AppDialog";

function GroupClassificationResetDialog({
  classification,
  busySequence,
  error,
  onClose,
  onConfirm,
}) {
  if (!classification) return null;

  return (
    <AppDialog
      title="Voltar para não configurado"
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
            className="group-classification-confirm-reset"
            disabled={busySequence !== null}
            onClick={onConfirm}
          >
            {busySequence === classification.classificationSequence
              ? "Salvando..."
              : "Deixar não configurado"}
          </button>
        </>
      }
    >
      <p>
        A configuração da classificação “{classification.description}” e os papéis dos grupos
        vinculados serão removidos. O cadastro da classificação no Tasy será mantido.
      </p>
      {error && (
        <p className="group-classifications-message is-error" role="alert">
          {error}
        </p>
      )}
    </AppDialog>
  );
}

export default GroupClassificationResetDialog;
