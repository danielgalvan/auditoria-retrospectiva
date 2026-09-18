import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import AppDialog from "../../components/dialog/AppDialog";
import AuditReadOnlyMessage from "../../components/auditReadOnly/AuditReadOnlyMessage";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import InternalAuditMessageDetail from "../../components/internalAuditMessages/InternalAuditMessageDetail";
import InternalAuditMessagesGrid from "../../components/internalAuditMessages/InternalAuditMessagesGrid";
import {
  createInternalAuditMessage,
  deleteInternalAuditMessage,
  getInternalAuditMessages,
  releaseInternalAuditMessage,
  updateInternalAuditMessage,
} from "../../services/internalAuditMessagesService";
import "./InternalAuditMessagesPage.css";

function InternalAuditMessagesPage() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const accountNumber = Number(searchParams.get("nr_seq_conta"));
  const hasAccount = Number.isInteger(accountNumber) && accountNumber > 0;
  const [messages, setMessages] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [detail, setDetail] = useState(null);
  const [messageToDelete, setMessageToDelete] = useState(null);
  const [isLoading, setIsLoading] = useState(hasAccount);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [showLegends, setShowLegends] = useState(false);
  const { isReadOnly } = useAuditEditability(auditNumber);
  const selectedMessage = messages.find((message) => message.sequence === selectedSequence) || null;

  useEffect(() => {
    if (!hasAccount) return undefined;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return [];
        setIsLoading(true);
        setError("");
        return getInternalAuditMessages(auditNumber, accountNumber);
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
  }, [auditNumber, accountNumber, hasAccount, reloadKey]);

  const refresh = () => setReloadKey((current) => current + 1);
  const saveDetail = async (text) => {
    try {
      if (detail?.sequence)
        await updateInternalAuditMessage(auditNumber, detail.sequence, text.trim());
      else await createInternalAuditMessage(auditNumber, accountNumber, text.trim());
      setDetail(null);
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

  return (
    <main className="internal-messages-page">
      <header className="internal-messages-header">
        <button type="button" onClick={() => navigate(`/audits/${auditNumber}`)}>
          ← Voltar
        </button>
        <h1>Mensagens internas — Auditoria nº {auditNumber}</h1>
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
      </header>
      <section className="internal-messages-context-card">
        Conta selecionada: <strong>{hasAccount ? accountNumber : "—"}</strong>
      </section>
      {!hasAccount ? (
        <p className="internal-messages-error">Nenhuma conta foi selecionada.</p>
      ) : (
        <>
          {error && <p className="internal-messages-error">{error}</p>}
          {detail ? (
            <InternalAuditMessageDetail
              key={detail.sequence || "new"}
              message={detail}
              onSave={saveDetail}
              onClose={() => setDetail(null)}
              isReadOnly={isReadOnly}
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
              onDelete={() => setMessageToDelete(selectedMessage)}
              isReadOnly={isReadOnly}
            />
          )}
        </>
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
    </main>
  );
}

export default InternalAuditMessagesPage;
