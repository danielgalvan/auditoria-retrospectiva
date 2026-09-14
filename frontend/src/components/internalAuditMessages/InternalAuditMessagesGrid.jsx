function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value))
    : "—";
}

function InternalAuditMessagesGrid({
  messages,
  isLoading,
  selectedMessage,
  onSelect,
  onAdd,
  onEdit,
  onRelease,
  onDelete,
  isReadOnly = false,
}) {
  return (
    <section className="internal-messages-card">
      <div className="internal-messages-card-header">
        <h2>Mensagens</h2>
        <div className="internal-messages-grid-actions">
          <button type="button" disabled={isReadOnly} title={isReadOnly ? "Essa auditoria foi finalizada e não pode ser editada." : undefined} onClick={onAdd}>Adicionar</button>
          <button type="button" disabled={isReadOnly || !selectedMessage?.canEdit} title={isReadOnly ? "Essa auditoria foi finalizada e não pode ser editada." : undefined} onClick={onEdit}>Editar</button>
          <button type="button" disabled={isReadOnly || !selectedMessage?.canRelease} title={isReadOnly ? "Essa auditoria foi finalizada e não pode ser editada." : undefined} onClick={onRelease}>Liberar</button>
          <button type="button" className="internal-message-delete-button" disabled={isReadOnly || !selectedMessage?.canDelete} title={isReadOnly ? "Essa auditoria foi finalizada e não pode ser editada." : undefined} onClick={onDelete}>Excluir</button>
        </div>
      </div>
      {isLoading && <p className="internal-messages-feedback">Carregando mensagens...</p>}
      {!isLoading && messages.length === 0 && <p className="internal-messages-feedback">Nenhuma mensagem encontrada.</p>}
      {!isLoading && messages.length > 0 && (
        <div className="internal-messages-table-wrapper">
          <table>
            <thead><tr><th>Status</th><th>Mensagem</th><th>Autor</th><th>Criação</th></tr></thead>
            <tbody>
              {messages.map((message) => {
                const isSelected = selectedMessage?.sequence === message.sequence;
                const status = message.released ? "Liberada" : "Rascunho";
                return (
                  <tr
                    key={message.sequence}
                    className={isSelected ? "is-selected" : ""}
                    tabIndex={0}
                    onClick={() => onSelect(message)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") onSelect(message);
                    }}
                  >
                    <td className="internal-message-status-cell"><span className={`internal-message-status ${message.released ? "released" : "draft"}`} title={status} aria-label={status} /></td>
                    <td>{message.message}</td><td>{message.author}</td><td>{formatDate(message.createdAt)}</td>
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
