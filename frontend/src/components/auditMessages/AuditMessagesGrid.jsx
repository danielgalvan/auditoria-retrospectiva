import { useEffect, useRef, useState } from "react";
import { getReadOnlyAuditMessage } from "../../utils/auditEditability";

import AppDialog from "../dialog/AppDialog";
import AuditMessageReceivedDetail from "./AuditMessageReceivedDetail";
import AuditMessageSendDetail from "./AuditMessageSendDetail";
import AuditMessageLogsDialog from "./AuditMessageLogsDialog";
import { deleteAuditMessageSend } from "../../services/auditMessageSendDeleteService";
import { createAuditMessageReceivedResponse } from "../../services/auditMessageReceivedResponseService";
import { sendAuditMessage } from "../../services/auditMessageSendService";

const MESSAGE_STATUS_LEGENDS = [
  { code: "S", label: "Sucesso", color: "#05b63d" },
  { code: "E", label: "Erro", color: "#df2935" },
  { code: "P", label: "Pendente", color: "#087dcc" },
];

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function MessageStatusIndicator({ status }) {
  const definition = MESSAGE_STATUS_LEGENDS.find((item) => item.code === status);
  const label = definition?.label || "Status não informado";
  return <span className="audit-message-status-indicator" style={{ "--message-status-color": definition?.color || "#a4a4a4" }} title={label} aria-label={label} />;
}

function MessageStatusLegend() {
  const [isOpen, setIsOpen] = useState(false);
  const legendRef = useRef(null);

  useEffect(() => {
    function closeLegend(event) {
      if (!legendRef.current?.contains(event.target)) setIsOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("mousedown", closeLegend);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeLegend);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div className="audit-message-status-legend" ref={legendRef}>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>Mostrar legendas</button>
      {isOpen && (
        <div className="audit-message-status-popover" role="dialog" aria-label="Legendas de status de mensagem">
          <button type="button" className="audit-message-status-close" aria-label="Fechar legendas" onClick={() => setIsOpen(false)}>×</button>
          <ul>
            {MESSAGE_STATUS_LEGENDS.map((status) => (
              <li key={status.code}>
                <span className="audit-message-status-indicator" style={{ "--message-status-color": status.color }} />
                {status.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function MessagesTable({ title, messages, isLoading, dateColumnLabel, selectedSequence, onSelect, onView, onDelete, onAdd, onRespond, onSend, onLogs, sendDisabled, isReadOnly = false }) {
  return (
    <section className="audit-messages-panel">
      <div className="audit-messages-panel-header">
        <h2>{title}</h2>
        <div className="audit-message-detail-actions">
          {onAdd && <button type="button" className="audit-messages-action-button" disabled={isReadOnly} title={isReadOnly ? getReadOnlyAuditMessage() : undefined} onClick={onAdd}>Adicionar</button>}
          <button type="button" className="audit-messages-action-button" disabled={!selectedSequence} onClick={onView}>Ver</button>
          {onSend && <button type="button" className="audit-messages-action-button" disabled={isReadOnly || !selectedSequence || sendDisabled} onClick={onSend}>Enviar</button>}
          {onRespond && <button type="button" className="audit-messages-action-button" disabled={isReadOnly || !selectedSequence} onClick={onRespond}>Responder</button>}
          {onLogs && <button type="button" className="audit-messages-action-button" disabled={!selectedSequence} onClick={onLogs}>Logs</button>}
          {onDelete && <button type="button" className="audit-messages-action-button audit-messages-delete-button" disabled={isReadOnly || !selectedSequence} onClick={onDelete}>Excluir</button>}
        </div>
      </div>
      {isLoading && <p className="audit-messages-feedback">Carregando mensagens...</p>}
      {!isLoading && messages.length === 0 && <p className="audit-messages-feedback">Nenhuma mensagem encontrada.</p>}
      {!isLoading && messages.length > 0 && (
        <div className="audit-messages-table-wrapper">
          <table className="audit-messages-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Conta</th><th>{dateColumnLabel}</th><th>Auditor origem</th><th>Auditor destino</th><th>Mensagem</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((message) => {
                const isSelected = selectedSequence === message.sequence;
                return (
                  <tr
                    key={message.sequence}
                    className={`audit-messages-row${isSelected ? " is-selected" : ""}`}
                    onClick={() => onSelect(message)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(message);
                      }
                    }}
                    tabIndex={0}
                    aria-selected={isSelected}
                  >
                    <td className="audit-message-status-cell"><MessageStatusIndicator status={message.status} /></td>
                    <td>{message.account_number || "—"}</td>
                    <td>{formatDate(message.generated_at || message.updated_at)}</td>
                    <td>{message.origin_auditor || "—"}</td>
                    <td>{message.destination_auditor || "—"}</td>
                    <td className="audit-message-text" title={message.message || ""}>{message.message || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AuditMessagesGrid({ messages, isLoading, details, onOpenDetail, onCloseDetail, auditNumber, accountNumber, onSentSaved, onSentDeleted, isReadOnly = false }) {
  const [selectedSequences, setSelectedSequences] = useState({ sent: null, received: null });
  const [messageToDelete, setMessageToDelete] = useState(null);
  const [messageToRespond, setMessageToRespond] = useState(null);
  const [isResponding, setIsResponding] = useState(false);
  const [messageToSend, setMessageToSend] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [messageToViewLogs, setMessageToViewLogs] = useState(null);

  const selectedSentMessage = messages.sent.find((message) => message.sequence === selectedSequences.sent) || null;
  const selectedReceivedMessage = messages.received.find((message) => message.sequence === selectedSequences.received) || null;

  async function deleteSelectedSentMessage() {
    await deleteAuditMessageSend(auditNumber, messageToDelete.sequence);
    onSentDeleted(messageToDelete.sequence);
    setMessageToDelete(null);
  }

  async function respondToReceivedMessage() {
    setIsResponding(true);
    try {
      await createAuditMessageReceivedResponse(auditNumber, messageToRespond.sequence);
      setMessageToRespond(null);
      onSentSaved();
    } finally {
      setIsResponding(false);
    }
  }

  async function sendSelectedMessage() {
    setIsSending(true);
    try {
      await sendAuditMessage(auditNumber, messageToSend.sequence);
      setMessageToSend(null);
      onSentSaved();
    } finally {
      setIsSending(false);
    }
  }

  return (
    <>
      <div className="audit-messages-grid">
        {details.sent ? (
          <AuditMessageSendDetail auditNumber={auditNumber} message={details.sent} onSaved={onSentSaved} onClose={() => onCloseDetail("sent")} isReadOnly={isReadOnly} />
        ) : (
          <MessagesTable
            title="Envio"
            messages={messages.sent}
            isLoading={isLoading}
            dateColumnLabel="Data de envio"
            selectedSequence={selectedSentMessage?.sequence}
            onSelect={(message) => setSelectedSequences((selected) => ({ ...selected, sent: message.sequence }))}
            onView={() => onOpenDetail("sent", selectedSentMessage)}
            onLogs={() => setMessageToViewLogs({ direction: "sent", message: selectedSentMessage })}
            onSend={() => setMessageToSend(selectedSentMessage)}
            sendDisabled={selectedSentMessage?.status !== "P"}
            onDelete={() => setMessageToDelete(selectedSentMessage)}
            onAdd={() => onOpenDetail("sent", { sequence: null, account_number: accountNumber, status: "P" })}
            isReadOnly={isReadOnly}
          />
        )}
        {details.received ? (
          <AuditMessageReceivedDetail message={details.received} onClose={() => onCloseDetail("received")} />
        ) : (
          <MessagesTable
            title="Recebimento"
            messages={messages.received}
            isLoading={isLoading}
            dateColumnLabel="Data"
            selectedSequence={selectedReceivedMessage?.sequence}
            onSelect={(message) => setSelectedSequences((selected) => ({ ...selected, received: message.sequence }))}
            onView={() => onOpenDetail("received", selectedReceivedMessage)}
            onLogs={() => setMessageToViewLogs({ direction: "received", message: selectedReceivedMessage })}
            onRespond={() => setMessageToRespond(selectedReceivedMessage)}
            isReadOnly={isReadOnly}
          />
        )}
      </div>
      <footer className="audit-messages-page-footer">
        <MessageStatusLegend />
      </footer>
      {messageToDelete && <AppDialog title="Excluir mensagem" footer={<><button type="button" onClick={() => setMessageToDelete(null)}>Cancelar</button><button type="button" className="audit-messages-delete-button" onClick={deleteSelectedSentMessage}>Excluir</button></>}><p>Excluir esta mensagem de envio?</p></AppDialog>}
      {messageToRespond && <AppDialog title="Responder mensagem" footer={<><button type="button" disabled={isResponding} onClick={() => setMessageToRespond(null)}>Cancelar</button><button type="button" disabled={isResponding} onClick={respondToReceivedMessage}>{isResponding ? "Respondendo..." : "Responder"}</button></>}><p>Criar um envio pendente como resposta a esta mensagem?</p></AppDialog>}
      {messageToSend && <AppDialog title="Enviar mensagem" footer={<><button type="button" disabled={isSending} onClick={() => setMessageToSend(null)}>Cancelar</button><button type="button" disabled={isSending} onClick={sendSelectedMessage}>{isSending ? "Enviando..." : "Enviar"}</button></>}><p>Enviar esta mensagem para a operadora?</p></AppDialog>}
      {messageToViewLogs && <AuditMessageLogsDialog auditNumber={auditNumber} direction={messageToViewLogs.direction} message={messageToViewLogs.message} onClose={() => setMessageToViewLogs(null)} />}
    </>
  );
}

export default AuditMessagesGrid;
