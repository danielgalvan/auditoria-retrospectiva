import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import AuditMessagesGrid from "../../components/auditMessages/AuditMessagesGrid";
import { getAuditMessages } from "../../services/auditMessagesService";
import "./AuditMessagesPage.css";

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

  useEffect(() => {
    if (!Number.isInteger(accountNumber) || accountNumber <= 0) {
      setError("Nenhuma conta foi selecionada para consultar as mensagens.");
      setIsLoading(false);
      return undefined;
    }

    let active = true;
    setIsLoading(true);
    setError("");
    setDetails({ sent: null, received: null });
    Promise.all([
      getAuditMessages(auditNumber, accountNumber, onlySelectedAccount, "sent"),
      getAuditMessages(auditNumber, accountNumber, onlySelectedAccount, "received"),
    ])
      .then(([sent, received]) => {
        if (active) setMessages({ sent, received });
      })
      .catch(() => {
        if (active) setError("Não foi possível carregar as mensagens da auditoria.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, [accountNumber, auditNumber, onlySelectedAccount]);

  return (
    <main className="audit-messages-page">
      <div className="audit-messages-page-header">
        <button type="button" className="audit-messages-back-button" onClick={() => navigate(`/audits/${auditNumber}`)}>← Voltar</button>
        <h1>Mensagens da auditoria — nº {auditNumber}</h1>
      </div>

      <section className="audit-messages-filter-card">
        <label className="audit-messages-scope">
          <input type="checkbox" checked={onlySelectedAccount} onChange={(event) => setOnlySelectedAccount(event.target.checked)} />
          Apenas conta selecionada
        </label>
        <span>Conta selecionada: <strong>{Number.isInteger(accountNumber) && accountNumber > 0 ? accountNumber : "—"}</strong></span>
      </section>

      {error ? (
        <p className="audit-messages-error">{error}</p>
      ) : (
        <AuditMessagesGrid
          messages={messages}
          isLoading={isLoading}
          details={details}
          onOpenDetail={(direction, message) => setDetails((current) => ({ ...current, [direction]: message }))}
          onCloseDetail={(direction) => setDetails((current) => ({ ...current, [direction]: null }))}
        />
      )}
    </main>
  );
}

export default AuditMessagesPage;
