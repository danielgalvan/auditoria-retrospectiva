import AppDialog from "../dialog/AppDialog";
import { formatDateTime } from "../../utils/dateTime";

function InternalAuditMessageRecipientsDialog({ message, recipients, isLoading, error, onClose }) {
  return (
    <AppDialog
      title="Destinatários e leituras"
      className="internal-message-recipients-dialog"
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <p className="internal-message-recipients-context">Mensagem nº {message.sequence}</p>
      {isLoading && <p role="status">Carregando destinatários...</p>}
      {error && <p role="alert">{error}</p>}
      {!isLoading && !error && recipients.length === 0 && (
        <p>Nenhum destinatário registrado para esta mensagem.</p>
      )}
      {!isLoading && recipients.length > 0 && (
        <div className="internal-message-recipients-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Destinatário</th>
                <th>Leitura</th>
              </tr>
            </thead>
            <tbody>
              {recipients.map((recipient) => {
                const isGroup = recipient.type === "group";
                const key = recipient.id || recipient.username;
                return (
                  <tr key={`${recipient.type || "user"}:${key}`}>
                    <td>
                      {isGroup ? `Grupo: ${recipient.displayName}` : recipient.displayName}
                      {!isGroup && <small>{recipient.username}</small>}
                    </td>
                    <td>
                      {recipient.readAt
                        ? isGroup
                          ? `Lida por ${recipient.readBy || "integrante do grupo"} em ${formatDateTime(recipient.readAt)}`
                          : `Lida em ${formatDateTime(recipient.readAt)}`
                        : isGroup
                          ? "Pendente para o grupo"
                          : "Pendente"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AppDialog>
  );
}

export default InternalAuditMessageRecipientsDialog;
