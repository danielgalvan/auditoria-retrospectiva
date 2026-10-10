import "./AuditMessagesGrid.css";
import AuditMessageReceivedDetail from "../details/AuditMessageReceivedDetail";
import AuditMessageSendDetail from "../details/AuditMessageSendDetail";
import AuditMessageCommandDialogs from "../dialogs/AuditMessageCommandDialogs";
import AuditMessagesPanel from "../panel/AuditMessagesPanel";
import AuditMessageStatusLegend from "../status/AuditMessageStatusLegend";
import { useAuditMessageWorkflow } from "../hooks/useAuditMessageWorkflow";

function AuditMessagesGrid({
  messages,
  isLoading,
  details,
  onOpenDetail,
  onCloseDetail,
  auditNumber,
  accountNumber,
  onSentSaved,
  onSentDeleted,
  isReadOnly = false,
}) {
  const workflow = useAuditMessageWorkflow({ auditNumber, messages, onSentSaved, onSentDeleted });
  const {
    selectedSentMessage,
    selectedReceivedMessage,
    selectSent,
    selectReceived,
    setMessageToDelete,
    setMessageToRespond,
    setMessageToSend,
    setMessageToViewLogs,
  } = workflow;

  return (
    <>
      <div className="audit-messages-grid">
        {details.sent ? (
          <AuditMessageSendDetail
            auditNumber={auditNumber}
            message={details.sent}
            onSaved={onSentSaved}
            onClose={() => onCloseDetail("sent")}
            isReadOnly={isReadOnly}
          />
        ) : (
          <AuditMessagesPanel
            title="Envio"
            messages={messages.sent}
            isLoading={isLoading}
            dateColumnLabel="Data de envio"
            selectedSequence={selectedSentMessage?.sequence}
            onSelect={selectSent}
            onView={() => onOpenDetail("sent", selectedSentMessage)}
            onLogs={() => setMessageToViewLogs({ direction: "sent", message: selectedSentMessage })}
            onSend={() => setMessageToSend(selectedSentMessage)}
            sendDisabled={selectedSentMessage?.status !== "P"}
            onDelete={() => setMessageToDelete(selectedSentMessage)}
            onAdd={() =>
              onOpenDetail("sent", { sequence: null, account_number: accountNumber, status: "P" })
            }
            isReadOnly={isReadOnly}
          />
        )}
        {details.received ? (
          <AuditMessageReceivedDetail
            message={details.received}
            onClose={() => onCloseDetail("received")}
          />
        ) : (
          <AuditMessagesPanel
            title="Recebimento"
            messages={messages.received}
            isLoading={isLoading}
            dateColumnLabel="Data"
            selectedSequence={selectedReceivedMessage?.sequence}
            onSelect={selectReceived}
            onView={() => onOpenDetail("received", selectedReceivedMessage)}
            onLogs={() =>
              setMessageToViewLogs({ direction: "received", message: selectedReceivedMessage })
            }
            onRespond={() => setMessageToRespond(selectedReceivedMessage)}
            isReadOnly={isReadOnly}
          />
        )}
      </div>
      <footer className="audit-messages-page-footer">
        <AuditMessageStatusLegend />
      </footer>
      <AuditMessageCommandDialogs auditNumber={auditNumber} workflow={workflow} />
    </>
  );
}

export default AuditMessagesGrid;
