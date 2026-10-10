import { formatDateTime } from "../../utils/dateTime";
import "../shared/StandardButton.css";

function getMessageReadStatus(message) {
  if (message.isAuthor) {
    if (message.recipientCount == null || message.readCount == null) {
      return "Leituras indisponíveis";
    }
    if (message.recipientCount === 0) {
      return message.released || message.cancelled ? "Sem destinatários" : "Ainda não liberada";
    }
    if (message.recipientType === "GROUP") {
      const noun = message.recipientCount === 1 ? "grupo lido" : "grupos lidos";
      return `${message.readCount} de ${message.recipientCount} ${noun}`;
    }
    const verb = message.readCount === 1 ? "leu" : "leram";
    return `${message.readCount} de ${message.recipientCount} ${verb}`;
  }

  if (!message.isRecipient) return "—";
  if (message.groupRecipientCount > 0) {
    const readCount = message.groupReadCount || 0;
    if (readCount >= message.groupRecipientCount) {
      return message.groupRecipientCount === 1 ? "Lida pelo grupo" : "Lida pelos grupos";
    }
    const pendingCount = message.groupRecipientCount - readCount;
    return `Pendente em ${pendingCount} de ${message.groupRecipientCount} grupos`;
  }
  return message.readAt ? "Confirmada" : "Pendente";
}

function InternalAuditMessagesGrid({
  messages,
  isLoading,
  selectedMessage,
  onSelect,
  onAdd,
  onEdit,
  onRelease,
  onCancel,
  onView,
  onViewRecipients,
  isReadOnly = false,
}) {
  return (
    <section className="internal-messages-card">
      <div className="internal-messages-card-header">
        <h2>Mensagens</h2>
        <div className="internal-messages-grid-actions">
          {isReadOnly ? (
            <>
              <button
                type="button"
                className="standard-action-button"
                disabled={!selectedMessage}
                onClick={onView}
              >
                Ver
              </button>
              {selectedMessage?.canViewRecipients && (
                <button type="button" className="standard-action-button" onClick={onViewRecipients}>
                  Destinatários
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" className="standard-action-button" onClick={onAdd}>
                Adicionar
              </button>
              <button
                type="button"
                className="standard-action-button"
                disabled={!selectedMessage?.canEdit}
                onClick={onEdit}
              >
                Editar
              </button>
              <button
                type="button"
                className="standard-action-button"
                disabled={!selectedMessage?.canRelease}
                onClick={onRelease}
              >
                Liberar
              </button>
              {selectedMessage?.isRecipient &&
                (selectedMessage.released || selectedMessage.cancelled) && (
                  <button type="button" className="standard-action-button" onClick={onView}>
                    Ver
                  </button>
                )}
              {selectedMessage?.canCancel && (
                <button
                  type="button"
                  className="standard-action-button internal-message-cancel-button"
                  onClick={onCancel}
                >
                  Cancelar
                </button>
              )}
              {selectedMessage?.canViewRecipients && (
                <button type="button" className="standard-action-button" onClick={onViewRecipients}>
                  Destinatários
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {isLoading && <p className="internal-messages-feedback">Carregando mensagens...</p>}
      {!isLoading && messages.length === 0 && (
        <p className="internal-messages-feedback">Nenhuma mensagem encontrada.</p>
      )}
      {!isLoading && messages.length > 0 && (
        <div className="internal-messages-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th scope="col" className="internal-message-sequence-cell">
                  Sequência
                </th>
                <th>Mensagem</th>
                <th>Autor</th>
                <th>Criação</th>
                <th>Leitura</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((message) => {
                const isSelected = selectedMessage?.sequence === message.sequence;
                const replacementMessage = messages.find(
                  (item) => item.sequence === message.replacementSequence,
                );
                const isReplaced = message.cancelled && Boolean(message.replacementSequence);
                const status = isReplaced
                  ? "Substituída"
                  : message.cancelled
                    ? "Cancelada"
                    : message.released
                      ? "Liberada"
                      : "Rascunho";
                const statusClass = message.cancelled
                  ? isReplaced
                    ? "replaced"
                    : "cancelled"
                  : message.released
                    ? "released"
                    : "draft";
                const replacementLabel = replacementMessage
                  ? replacementMessage.cancelled
                    ? "Versão seguinte"
                    : replacementMessage.released
                      ? "Nova versão liberada"
                      : "Nova versão em edição"
                  : "Nova versão";
                return (
                  <tr
                    key={message.sequence}
                    id={`internal-audit-message-${message.sequence}`}
                    className={isSelected ? "is-selected" : ""}
                    tabIndex={0}
                    onClick={() => onSelect(message)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") onSelect(message);
                    }}
                  >
                    <td className="internal-message-status-cell">
                      <span
                        className={`internal-message-status ${statusClass}`}
                        title={
                          message.replacementSequence
                            ? `${status}. ${replacementLabel}: nº ${message.replacementSequence}`
                            : status
                        }
                        aria-label={status}
                      />
                    </td>
                    <td className="internal-message-sequence-cell">{message.sequence}</td>
                    <td>
                      {message.message}
                      {message.replacementSequence && (
                        <div className="internal-message-replacement-link">
                          {replacementLabel}: mensagem {message.replacementSequence}
                          {replacementMessage && (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                document
                                  .getElementById(
                                    `internal-audit-message-${replacementMessage.sequence}`,
                                  )
                                  ?.scrollIntoView?.({ block: "nearest" });
                                onSelect(replacementMessage);
                              }}
                            >
                              Ir para a mensagem
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td>{message.author}</td>
                    <td>{formatDateTime(message.createdAt)}</td>
                    <td>{getMessageReadStatus(message)}</td>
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

export default InternalAuditMessagesGrid;
