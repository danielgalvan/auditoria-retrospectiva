import AppDialog from "../../../components/dialog/AppDialog";

function GroupAuditorDeleteDialog({ group, busySequence, error, onClose, onConfirm }) {
  if (!group) return null;

  return (
    <AppDialog
      title="Excluir configuração do grupo"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="group-auditor-cancel"
            disabled={busySequence !== null}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="group-auditor-confirm-delete"
            disabled={busySequence !== null}
            onClick={onConfirm}
          >
            {busySequence === group.sequence ? "Excluindo..." : "Excluir configuração"}
          </button>
        </>
      }
    >
      <p>
        A regra do grupo “{group.name}” será removida da interface. O grupo cadastrado no Tasy não
        será alterado.
      </p>
      {error && (
        <p className="group-auditors-message is-error" role="alert">
          {error}
        </p>
      )}
    </AppDialog>
  );
}

export default GroupAuditorDeleteDialog;
