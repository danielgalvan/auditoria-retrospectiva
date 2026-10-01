import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AuditReadOnlyMessage from "../../components/auditReadOnly/AuditReadOnlyMessage";
import AppDialog from "../../components/dialog/AppDialog";
import InternalAuditMessageDetail from "../../components/internalAuditMessages/InternalAuditMessageDetail";
import InternalAuditMessageReleaseDialog from "../../components/internalAuditMessages/InternalAuditMessageReleaseDialog";
import InternalAuditMessageRecipientsDialog from "../../components/internalAuditMessages/InternalAuditMessageRecipientsDialog";
import InternalAuditMessagesGrid from "../../components/internalAuditMessages/InternalAuditMessagesGrid";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { useInternalAuditMessages } from "./useInternalAuditMessages";
import "./InternalAuditMessagesPage.css";

function InternalAuditMessagesPage() {
  const { analysisSequence } = useParams();
  const navigate = useNavigate();
  const [showLegends, setShowLegends] = useState(false);
  const { isReadOnly } = useAuditEditability(analysisSequence);
  const {
    messages,
    selectedMessage,
    detail,
    messageToCancel,
    messageToRelease,
    recipientGroups,
    isLoadingRecipientGroups,
    recipientGroupsError,
    recipientUsers,
    isLoadingRecipientUsers,
    recipientUsersError,
    recipientsDialogMessage,
    messageRecipients,
    isLoadingRecipients,
    recipientsError,
    isLoading,
    error,
    selectMessage,
    closeDetail,
    closeCancelConfirmation,
    openNewMessage,
    editSelectedMessage,
    viewSelectedMessage,
    saveDetail,
    requestReleaseSelectedMessage,
    closeReleaseDialog,
    confirmReleaseMessage,
    requestCancelSelectedMessage,
    confirmCancelMessage,
    confirmSelectedMessageRead,
    openSelectedMessageRecipients,
    closeRecipientsDialog,
  } = useInternalAuditMessages(analysisSequence);

  return (
    <main className="internal-messages-page">
      <header className="internal-messages-header">
        <button type="button" onClick={() => navigate(`/audits/${analysisSequence}`)}>
          ← Voltar
        </button>
        <h1>Mensagens internas — Análise nº {analysisSequence}</h1>
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
      </header>

      {error && (
        <p className="internal-messages-error" role="alert">
          {error}
        </p>
      )}

      {detail ? (
        <InternalAuditMessageDetail
          key={detail.sequence || "new"}
          message={detail}
          onSave={saveDetail}
          onClose={closeDetail}
          onConfirmRead={confirmSelectedMessageRead}
          isReadOnly={isReadOnly}
          isViewOnly={detail.viewOnly}
        />
      ) : (
        <InternalAuditMessagesGrid
          messages={messages}
          isLoading={isLoading}
          selectedMessage={selectedMessage}
          onSelect={selectMessage}
          onAdd={openNewMessage}
          onEdit={editSelectedMessage}
          onRelease={requestReleaseSelectedMessage}
          onCancel={requestCancelSelectedMessage}
          onView={viewSelectedMessage}
          onViewRecipients={openSelectedMessageRecipients}
          isReadOnly={isReadOnly}
        />
      )}

      <footer className="internal-messages-footer">
        <div className="internal-messages-legend">
          <button
            type="button"
            aria-expanded={showLegends}
            onClick={() => setShowLegends((open) => !open)}
          >
            Mostrar legendas
          </button>
          {showLegends && <MessageLegend onClose={() => setShowLegends(false)} />}
        </div>
      </footer>

      <MessageConfirmations
        messageToCancel={messageToCancel}
        onCloseCancel={closeCancelConfirmation}
        onConfirmCancel={confirmCancelMessage}
      />
      {messageToRelease && (
        <InternalAuditMessageReleaseDialog
          message={messageToRelease}
          groups={recipientGroups}
          isLoadingGroups={isLoadingRecipientGroups}
          groupsError={recipientGroupsError}
          users={recipientUsers}
          isLoadingUsers={isLoadingRecipientUsers}
          usersError={recipientUsersError}
          onClose={closeReleaseDialog}
          onConfirm={confirmReleaseMessage}
        />
      )}
      {recipientsDialogMessage && (
        <InternalAuditMessageRecipientsDialog
          message={recipientsDialogMessage}
          recipients={messageRecipients}
          isLoading={isLoadingRecipients}
          error={recipientsError}
          onClose={closeRecipientsDialog}
        />
      )}
    </main>
  );
}

function MessageLegend({ onClose }) {
  return (
    <div className="internal-messages-legend-popover">
      <button type="button" aria-label="Fechar legendas" onClick={onClose}>
        ×
      </button>
      <ul>
        <li>
          <span className="internal-message-status released" /> Liberada
        </li>
        <li>
          <span className="internal-message-status draft" /> Rascunho
        </li>
        <li>
          <span className="internal-message-status cancelled" /> Cancelada
        </li>
        <li>
          <span className="internal-message-status replaced" /> Substituída
        </li>
      </ul>
    </div>
  );
}

function MessageConfirmations({ messageToCancel, onCloseCancel, onConfirmCancel }) {
  return (
    <>
      {messageToCancel && (
        <AppDialog
          title="Cancelar mensagem"
          footer={
            <>
              <button type="button" onClick={onCloseCancel}>
                Voltar
              </button>
              <button
                type="button"
                className="internal-message-cancel-button"
                onClick={onConfirmCancel}
              >
                Confirmar cancelamento
              </button>
            </>
          }
        >
          <p>Cancelar esta mensagem liberada? Ela deixará de aparecer para os demais usuários.</p>
        </AppDialog>
      )}
    </>
  );
}

export default InternalAuditMessagesPage;
