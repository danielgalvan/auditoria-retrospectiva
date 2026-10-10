import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import "./AuditMessagesPage.css";
import AuditMessagesGrid from "../../components/auditMessages/grid/AuditMessagesGrid";
import AuditReadOnlyMessage from "../../components/auditReadOnly/AuditReadOnlyMessage";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { getAuditMessages } from "../../services/messages/audit/auditMessagesService";

function AuditMessagesPage() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const accountNumber = Number(searchParams.get("nr_seq_conta"));
  const [onlySelectedAccount, setOnlySelectedAccount] = useState(true);
  const [messages, setMessages] = useState({ sent: [], received: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [details, setDetails] = useState({ sent: null, received: null });
  const [reloadKey, setReloadKey] = useState(0);
  const { isReadOnly } = useAuditEditability(auditNumber);
  const hasSelectedAccount = Number.isInteger(accountNumber) && accountNumber > 0;
  const pageError = hasSelectedAccount
    ? error
    : "Nenhuma conta foi selecionada para consultar as mensagens.";

  useEffect(() => {
    if (!hasSelectedAccount) return undefined;

    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return [];
        setIsLoading(true);
        setError("");
        return Promise.all([
          getAuditMessages(auditNumber, accountNumber, onlySelectedAccount, "sent"),
          getAuditMessages(auditNumber, accountNumber, onlySelectedAccount, "received"),
        ]);
      })
      .then(([sent, received]) => {
        if (active) setMessages({ sent: sent || [], received: received || [] });
      })
      .catch(() => {
        if (active) setError("Não foi possível carregar as mensagens da auditoria.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accountNumber, auditNumber, hasSelectedAccount, onlySelectedAccount, reloadKey]);

  return (
    <main className="audit-messages-page">
      <div className="audit-messages-page-header">
        <button
          type="button"
          className="audit-messages-back-button"
          onClick={() => navigate(`/audits/${auditNumber}`)}
        >
          ← Voltar
        </button>
        <h1>Mensagens da auditoria — nº {auditNumber}</h1>
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
      </div>

      <section className="audit-messages-filter-card">
        <label className="audit-messages-scope">
          <input
            type="checkbox"
            checked={onlySelectedAccount}
            onChange={(event) => {
              setOnlySelectedAccount(event.target.checked);
              setDetails({ sent: null, received: null });
            }}
          />
          Apenas conta selecionada
        </label>
        <span>
          Conta selecionada:{" "}
          <strong>
            {Number.isInteger(accountNumber) && accountNumber > 0 ? accountNumber : "—"}
          </strong>
        </span>
      </section>

      {pageError ? (
        <p className="audit-messages-error">{pageError}</p>
      ) : (
        <AuditMessagesGrid
          messages={messages}
          isLoading={isLoading}
          details={details}
          auditNumber={auditNumber}
          accountNumber={accountNumber}
          onOpenDetail={(direction, message) =>
            setDetails((current) => ({ ...current, [direction]: message }))
          }
          onCloseDetail={(direction) =>
            setDetails((current) => ({ ...current, [direction]: null }))
          }
          onSentSaved={() => setReloadKey((current) => current + 1)}
          onSentDeleted={(sequence) =>
            setMessages((current) => ({
              ...current,
              sent: current.sent.filter((message) => message.sequence !== sequence),
            }))
          }
          isReadOnly={isReadOnly}
        />
      )}
    </main>
  );
}

export default AuditMessagesPage;
