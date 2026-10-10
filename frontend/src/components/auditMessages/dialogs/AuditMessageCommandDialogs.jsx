import AppDialog from "../../dialog/AppDialog";
import AuditMessageLogsDialog from "./AuditMessageLogsDialog";

function AuditMessageCommandDialogs({ auditNumber, workflow }) {
  const {
    messageToDelete,
    setMessageToDelete,
    messageToRespond,
    setMessageToRespond,
    messageToSend,
    setMessageToSend,
    messageToViewLogs,
    setMessageToViewLogs,
    isResponding,
    isSending,
    deleteError,
    responseError,
    sendError,
    deleteSelectedSentMessage,
    respondToReceivedMessage,
    sendSelectedMessage,
  } = workflow;

  return (
    <>
      {messageToDelete && (
        <AppDialog
          title="Excluir mensagem"
          footer={
            <ConfirmationButtons
              onCancel={() => setMessageToDelete(null)}
              onConfirm={deleteSelectedSentMessage}
              confirmLabel="Excluir"
              danger
            />
          }
        >
          <p>Excluir esta mensagem de envio?</p>
          {deleteError && <p role="alert">{deleteError}</p>}
        </AppDialog>
      )}
      {messageToRespond && (
        <AppDialog
          title="Responder mensagem"
          footer={
            <ConfirmationButtons
              onCancel={() => setMessageToRespond(null)}
              onConfirm={respondToReceivedMessage}
              confirmLabel={isResponding ? "Respondendo..." : "Responder"}
              isBusy={isResponding}
            />
          }
        >
          <p>Criar um envio pendente como resposta a esta mensagem?</p>
          {responseError && <p role="alert">{responseError}</p>}
        </AppDialog>
      )}
      {messageToSend && (
        <AppDialog
          title="Enviar mensagem"
          footer={
            <ConfirmationButtons
              onCancel={() => setMessageToSend(null)}
              onConfirm={sendSelectedMessage}
              confirmLabel={isSending ? "Enviando..." : "Enviar"}
              isBusy={isSending}
            />
          }
        >
          <p>Enviar esta mensagem para a operadora?</p>
          {sendError && <p role="alert">{sendError}</p>}
        </AppDialog>
      )}
      {messageToViewLogs && (
        <AuditMessageLogsDialog
          auditNumber={auditNumber}
          direction={messageToViewLogs.direction}
          message={messageToViewLogs.message}
          onClose={() => setMessageToViewLogs(null)}
        />
      )}
    </>
  );
}

function ConfirmationButtons({
  onCancel,
  onConfirm,
  confirmLabel,
  isBusy = false,
  danger = false,
}) {
  return (
    <>
      <button type="button" disabled={isBusy} onClick={onCancel}>
        Cancelar
      </button>
      <button
        type="button"
        className={danger ? "audit-messages-delete-button" : undefined}
        disabled={isBusy}
        onClick={onConfirm}
      >
        {confirmLabel}
      </button>
    </>
  );
}

export default AuditMessageCommandDialogs;
