import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import { formatDateTime } from "../../../utils/dateTime";
import "../../shared/StandardButton.css";
import { AuditMessageStatusIndicator } from "../status/AuditMessageStatusLegend";

function AuditMessagesPanel({
  title,
  messages,
  isLoading,
  dateColumnLabel,
  selectedSequence,
  onSelect,
  onView,
  onDelete,
  onAdd,
  onRespond,
  onSend,
  onLogs,
  sendDisabled,
  isReadOnly = false,
}) {
  return (
    <section className="audit-messages-panel">
      <div className="audit-messages-panel-header">
        <h2>{title}</h2>
        <div className="audit-message-detail-actions">
          {onAdd && (
            <ActionButton
              label="Adicionar"
              onClick={onAdd}
              disabled={isReadOnly}
              readOnly={isReadOnly}
            />
          )}
          <ActionButton label="Ver" onClick={onView} disabled={!selectedSequence} />
          {onSend && (
            <ActionButton
              label="Enviar"
              onClick={onSend}
              disabled={isReadOnly || !selectedSequence || sendDisabled}
            />
          )}
          {onRespond && (
            <ActionButton
              label="Responder"
              onClick={onRespond}
              disabled={isReadOnly || !selectedSequence}
            />
          )}
          {onLogs && <ActionButton label="Logs" onClick={onLogs} disabled={!selectedSequence} />}
          {onDelete && (
            <ActionButton
              label="Excluir"
              onClick={onDelete}
              disabled={isReadOnly || !selectedSequence}
              danger
            />
          )}
        </div>
      </div>
      {isLoading && <p className="audit-messages-feedback">Carregando mensagens...</p>}
      {!isLoading && messages.length === 0 && (
        <p className="audit-messages-feedback">Nenhuma mensagem encontrada.</p>
      )}
      {!isLoading && messages.length > 0 && (
        <div className="audit-messages-table-wrapper">
          <table className="audit-messages-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Conta</th>
                <th>{dateColumnLabel}</th>
                <th>Auditor origem</th>
                <th>Auditor destino</th>
                <th>Mensagem</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((message) => (
                <MessageRow
                  key={message.sequence}
                  message={message}
                  isSelected={selectedSequence === message.sequence}
                  onSelect={onSelect}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ActionButton({ label, onClick, disabled, readOnly, danger = false }) {
  return (
    <button
      type="button"
      className={`standard-action-button audit-messages-action-button${danger ? " audit-messages-delete-button" : ""}`}
      disabled={disabled}
      title={readOnly ? getReadOnlyAuditMessage() : undefined}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function MessageRow({ message, isSelected, onSelect }) {
  return (
    <tr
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
      <td className="audit-message-status-cell">
        <AuditMessageStatusIndicator status={message.status} />
      </td>
      <td>{message.account_number || "—"}</td>
      <td>{formatDateTime(message.generated_at || message.updated_at)}</td>
      <td>{message.origin_auditor || "—"}</td>
      <td>{message.destination_auditor || "—"}</td>
      <td className="audit-message-text" title={message.message || ""}>
        {message.message || "—"}
      </td>
    </tr>
  );
}

export default AuditMessagesPanel;
