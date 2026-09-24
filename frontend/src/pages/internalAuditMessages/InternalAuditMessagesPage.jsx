import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AppDialog from "../../components/dialog/AppDialog";
import AuditReadOnlyMessage from "../../components/auditReadOnly/AuditReadOnlyMessage";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import InternalAuditMessageDetail from "../../components/internalAuditMessages/InternalAuditMessageDetail";
import InternalAuditMessagesGrid from "../../components/internalAuditMessages/InternalAuditMessagesGrid";
import {
  cancelInternalAuditMessage,
  createInternalAuditMessage,
  deleteInternalAuditMessage,
  getInternalAuditMessages,
  releaseInternalAuditMessage,
  replaceInternalAuditMessage,
  updateInternalAuditMessage,
} from "../../services/internalAuditMessagesService";
import "./InternalAuditMessagesPage.css";

function InternalAuditMessagesPage() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [detail, setDetail] = useState(null);
  const [messageToDelete, setMessageToDelete] = useState(null);
  const [messageToCancel, setMessageToCancel] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [showLegends, setShowLegends] = useState(false);
  const { isReadOnly } = useAuditEditability(auditNumber);
  const selectedMessage = messages.find((message) => message.sequence === selectedSequence) || null;

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return [];
        setIsLoading(true);
        setError("");
        return getInternalAuditMessages(auditNumber);
      })
      .then((data) => {
        if (active) setMessages(data || []);
      })
      .catch((requestError) => {
        if (active)
          setError(requestError.message || "Não foi possível carregar as mensagens internas.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auditNumber, reloadKey]);

  const refresh = () => setReloadKey((current) => current + 1);
  const saveDetail = async (text) => {
    try {
      let newSequence;
      if (detail?.sequence && detail?.released) {
        const replacement = await replaceInternalAuditMessage(
          auditNumber,
          detail.sequence,
          text.trim(),
        );
        newSequence = replacement.sequence;
      } else if (detail?.sequence) {
        await updateInternalAuditMessage(auditNumber, detail.sequence, text.trim());
      } else {
        await createInternalAuditMessage(auditNumber, text.trim());
      }
      setDetail(null);
      if (newSequence) setSelectedSequence(newSequence);
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const releaseSelected = async () => {
    try {
      await releaseInternalAuditMessage(auditNumber, selectedMessage.sequence);
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const deleteSelected = async () => {
    try {
      await deleteInternalAuditMessage(auditNumber, messageToDelete.sequence);
      setMessageToDelete(null);
      setSelectedSequence(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const cancelSelected = async () => {
    try {
      await cancelInternalAuditMessage(auditNumber, messageToCancel.sequence);
      setMessageToCancel(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <main className="internal-messages-page">
      <header className="internal-messages-header">
        <button type="button" onClick={() => navigate(`/audits/${auditNumber}`)}>
          ← Voltar
        </button>
        <h1>Mensagens internas — Auditoria nº {auditNumber}</h1>
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
      </header>
      {error && <p className="internal-messages-error">{error}</p>}
      {detail ? (
        <InternalAuditMessageDetail
          key={detail.sequence || "new"}
          message={detail}
          onSave={saveDetail}
          onClose={() => setDetail(null)}
          isReadOnly={isReadOnly}
          isViewOnly={detail.viewOnly}
        />
      ) : (
        <InternalAuditMessagesGrid
          messages={messages}
          isLoading={isLoading}
          selectedMessage={selectedMessage}
          onSelect={(message) => setSelectedSequence(message.sequence)}
          onAdd={() => setDetail({ sequence: null, message: "" })}
          onEdit={() => setDetail(selectedMessage)}
          onRelease={releaseSelected}
          onCancel={() => setMessageToCancel(selectedMessage)}
          onDelete={() => setMessageToDelete(selectedMessage)}
          onView={() => setDetail({ ...selectedMessage, viewOnly: true })}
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
          {showLegends && (
            <div className="internal-messages-legend-popover">
              <button
                type="button"
                aria-label="Fechar legendas"
                onClick={() => setShowLegends(false)}
              >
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
          )}
        </div>
      </footer>
      {messageToDelete && (
        <AppDialog
          title="Excluir mensagem"
          footer={
            <>
              <button type="button" onClick={() => setMessageToDelete(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="internal-message-delete-button"
                onClick={deleteSelected}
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
              <button type="button" onClick={() => setMessageToCancel(null)}>
                Voltar
              </button>
              <button
                type="button"
                className="internal-message-cancel-button"
                onClick={cancelSelected}
              >
                Confirmar cancelamento
              </button>
            </>
          }
        >
          <p>Cancelar esta mensagem liberada? Ela deixará de aparecer para os demais usuários.</p>
        </AppDialog>
      )}
    </main>
  );
}

export default InternalAuditMessagesPage;
