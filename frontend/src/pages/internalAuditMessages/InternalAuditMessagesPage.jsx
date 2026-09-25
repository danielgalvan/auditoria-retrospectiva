import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AuditReadOnlyMessage from "../../components/auditReadOnly/AuditReadOnlyMessage";
import AppDialog from "../../components/dialog/AppDialog";
import InternalAuditMessageDetail from "../../components/internalAuditMessages/InternalAuditMessageDetail";
import InternalAuditMessagesGrid from "../../components/internalAuditMessages/InternalAuditMessagesGrid";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { useInternalAuditMessages } from "./useInternalAuditMessages";
import "./InternalAuditMessagesPage.css";

function InternalAuditMessagesPage() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const [showLegends, setShowLegends] = useState(false);
  const { isReadOnly } = useAuditEditability(auditNumber);
  const {
    messages,
    selectedMessage,
    detail,
    messageToDelete,
    messageToCancel,
    isLoading,
    error,
    selectMessage,
    closeDetail,
    closeDeleteConfirmation,
    closeCancelConfirmation,
    openNewMessage,
    editSelectedMessage,
    viewSelectedMessage,
    saveDetail,
    releaseSelectedMessage,
    requestDeleteSelectedMessage,
    confirmDeleteMessage,
    requestCancelSelectedMessage,
    confirmCancelMessage,
  } = useInternalAuditMessages(auditNumber);

  return (
    <main className="internal-messages-page">
      <header className="internal-messages-header">
        <button type="button" onClick={() => navigate(`/audits/${auditNumber}`)}>
          ← Voltar
        </button>
        <h1>Mensagens internas — Auditoria nº {auditNumber}</h1>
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
          onRelease={releaseSelectedMessage}
          onCancel={requestCancelSelectedMessage}
          onDelete={requestDeleteSelectedMessage}
          onView={viewSelectedMessage}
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
        messageToDelete={messageToDelete}
        messageToCancel={messageToCancel}
        onCloseDelete={closeDeleteConfirmation}
        onConfirmDelete={confirmDeleteMessage}
        onCloseCancel={closeCancelConfirmation}
        onConfirmCancel={confirmCancelMessage}
      />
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
          <span className="internal-message-status superseded" /> Substituída
        </li>
      </ul>
    </div>
  );
}

function MessageConfirmations({
  messageToDelete,
  messageToCancel,
  onCloseDelete,
  onConfirmDelete,
  onCloseCancel,
  onConfirmCancel,
}) {
  return (
    <>
      {messageToDelete && (
        <AppDialog
          title="Excluir mensagem"
          footer={
            <>
              <button type="button" onClick={onCloseDelete}>
                Cancelar
              </button>
              <button
                type="button"
                className="internal-message-delete-button"
                onClick={onConfirmDelete}
              >
                Excluir
              </button>
            </>
          }
        >
          <p>Excluir esta mensagem interna?</p>
        </AppDialog>
      )}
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
