import { useEffect, useState } from "react";

import { getAuditMessageLogs } from "../../services/auditMessageLogsService";

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function AuditMessageLogsDialog({ auditNumber, message, direction, onClose }) {
  const [transmissions, setTransmissions] = useState([]);
  const [selectedTransmission, setSelectedTransmission] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAuditMessageLogs(auditNumber, message.sequence, direction)
      .then((items) => {
        if (!active) return;
        setTransmissions(items);
        setSelectedTransmission(items[0] || null);
      })
      .catch(() => active && setError("Não foi possível carregar os logs deste envio."))
      .finally(() => active && setIsLoading(false));
    return () => { active = false; };
  }, [auditNumber, direction, message.sequence]);

  const logContent = selectedTransmission?.logs?.[0]?.content;

  return (
    <div className="audit-message-logs-backdrop" role="presentation">
      <section className="audit-message-logs-dialog" role="dialog" aria-modal="true" aria-label={`Logs do envio ${message.sequence}`}>
        <header className="audit-message-logs-header">
          <h2>Logs do {direction === "received" ? "recebimento" : "envio"} — sequência nº {message.sequence}</h2>
          <button type="button" aria-label="Fechar logs" onClick={onClose}>×</button>
        </header>
        <div className="audit-message-logs-content">
          {isLoading && <p className="audit-message-logs-feedback">Carregando logs...</p>}
          {error && <p className="audit-message-logs-error">{error}</p>}
          {!isLoading && !error && transmissions.length === 0 && <p className="audit-message-logs-feedback">Nenhuma transmissão encontrada para este envio.</p>}
          {!isLoading && !error && transmissions.length > 0 && (
            <>
              <div className="audit-message-log-table-wrapper">
                <table className="audit-message-log-table">
                  <thead>
                    <tr><th>Status</th><th>Transmissão</th><th>Data de envio</th><th>Usuário</th></tr>
                  </thead>
                  <tbody>
                    {transmissions.map((transmission) => (
                      <tr
                        key={transmission.sequence}
                        className={selectedTransmission?.sequence === transmission.sequence ? "is-selected" : ""}
                        onClick={() => setSelectedTransmission(transmission)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedTransmission(transmission);
                          }
                        }}
                      >
                        <td><span className={`audit-message-log-status-dot status-${transmission.status}`} title={transmission.status || "Status não informado"} /></td>
                        <td>{transmission.sequence}</td>
                        <td>{formatDate(transmission.sent_at)}</td>
                        <td>{transmission.username || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <label className="audit-message-log-content-label">
                JSON / retorno da integração
                <textarea readOnly value={logContent || "Nenhum log disponível para esta transmissão."} />
              </label>
            </>
          )}
        </div>
        <footer className="audit-message-logs-footer"><button type="button" onClick={onClose}>Fechar</button></footer>
      </section>
    </div>
  );
}

export default AuditMessageLogsDialog;
