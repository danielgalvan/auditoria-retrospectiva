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
                <th>Usuário</th>
                <th>Leitura</th>
              </tr>
            </thead>
            <tbody>
              {recipients.map((recipient) => (
                <tr key={recipient.username}>
                  <td>
                    {recipient.displayName}
                    <small>{recipient.username}</small>
                  </td>
                  <td>
                    {recipient.readAt ? `Lida em ${formatDateTime(recipient.readAt)}` : "Pendente"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppDialog>
  );
}

export default InternalAuditMessageRecipientsDialog;
