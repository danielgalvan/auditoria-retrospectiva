import { formatDateTime } from "../../utils/dateTime";

function InternalAuditMessagesGrid({
  messages,
  isLoading,
  selectedMessage,
  onSelect,
  onAdd,
  onEdit,
  onRelease,
  onCancel,
  onDelete,
  onView,
  isReadOnly = false,
}) {
  return (
    <section className="internal-messages-card">
      <div className="internal-messages-card-header">
        <h2>Mensagens</h2>
        <div className="internal-messages-grid-actions">
          {isReadOnly ? (
            <button type="button" disabled={!selectedMessage} onClick={onView}>
              Ver
            </button>
          ) : (
            <>
              <button type="button" onClick={onAdd}>
                Adicionar
              </button>
              <button type="button" disabled={!selectedMessage?.canEdit} onClick={onEdit}>
                Editar
              </button>
              <button type="button" disabled={!selectedMessage?.canRelease} onClick={onRelease}>
                Liberar
              </button>
              {selectedMessage?.canCancel && (
                <button type="button" className="internal-message-cancel-button" onClick={onCancel}>
                  Cancelar
                </button>
              )}
              <button
                type="button"
                className="internal-message-delete-button"
                disabled={!selectedMessage?.canDelete}
                onClick={onDelete}
              >
                Excluir
              </button>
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
              </tr>
            </thead>
            <tbody>
              {messages.map((message) => {
                const isSelected = selectedMessage?.sequence === message.sequence;
                const replacementMessage = messages.find(
                  (item) => item.sequence === message.replacementSequence,
                );
                const status = message.cancelled
                  ? "Cancelada"
                  : message.superseded
                    ? "Substituída"
                    : message.released
                      ? "Liberada"
                      : "Rascunho";
                const statusClass = message.cancelled
                  ? "cancelled"
                  : message.superseded
                    ? "superseded"
                    : message.released
                      ? "released"
                      : "draft";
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
                            ? `${status}. Nova versão: nº ${message.replacementSequence}`
                            : status
                        }
                        aria-label={status}
                      />
                    </td>
                    <td className="internal-message-sequence-cell">{message.sequence}</td>
                    <td>
                      {message.message}
                      {message.superseded && message.replacementSequence && (
                        <div className="internal-message-replacement-link">
                          Substituída pela mensagem {message.replacementSequence}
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
