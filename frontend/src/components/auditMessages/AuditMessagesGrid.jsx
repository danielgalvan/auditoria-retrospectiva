import { useEffect, useRef, useState } from "react";

import AuditMessageReceivedDetail from "./AuditMessageReceivedDetail";
import AuditMessageSendDetail from "./AuditMessageSendDetail";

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

function MessagesTable({ title, messages, isLoading, dateColumnLabel, selectedSequence, onSelect, onView }) {
  return (
    <section className="audit-messages-panel">
      <div className="audit-messages-panel-header">
        <h2>{title}</h2>
        <button type="button" className="audit-messages-action-button" disabled={!selectedSequence} onClick={onView}>Ver</button>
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

function AuditMessagesGrid({ messages, isLoading, details, onOpenDetail, onCloseDetail }) {
  const [selectedMessages, setSelectedMessages] = useState({ sent: null, received: null });

  useEffect(() => {
    setSelectedMessages({ sent: null, received: null });
  }, [messages]);

  return (
    <>
      <div className="audit-messages-grid">
        {details.sent ? (
          <AuditMessageSendDetail message={details.sent} onClose={() => onCloseDetail("sent")} />
        ) : (
          <MessagesTable
            title="Envio"
            messages={messages.sent}
            isLoading={isLoading}
            dateColumnLabel="Data de envio"
            selectedSequence={selectedMessages.sent?.sequence}
            onSelect={(message) => setSelectedMessages((selected) => ({ ...selected, sent: message }))}
            onView={() => onOpenDetail("sent", selectedMessages.sent)}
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
            selectedSequence={selectedMessages.received?.sequence}
            onSelect={(message) => setSelectedMessages((selected) => ({ ...selected, received: message }))}
            onView={() => onOpenDetail("received", selectedMessages.received)}
          />
        )}
      </div>
      <footer className="audit-messages-page-footer">
        <MessageStatusLegend />
      </footer>
    </>
  );
}

export default AuditMessagesGrid;
