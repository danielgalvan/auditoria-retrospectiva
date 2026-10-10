import { useEffect, useState } from "react";

import "./AuditMessageLogsDialog.css";
import { getAuditMessageLogs } from "../../../services/messages/audit/auditMessageLogsService";
import { formatDateTime } from "../../../utils/dateTime";
import AppDialog from "../../dialog/AppDialog";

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
    return () => {
      active = false;
    };
  }, [auditNumber, direction, message.sequence]);

  const logContent = selectedTransmission?.logs?.[0]?.content;

  return (
    <AppDialog
      title={`Logs do ${direction === "received" ? "recebimento" : "envio"} — sequência nº ${message.sequence}`}
      className="audit-message-logs-dialog"
      onClose={onClose}
      closeLabel="Fechar logs"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <div className="audit-message-logs-content">
        {isLoading && <p className="audit-message-logs-feedback">Carregando logs...</p>}
        {error && <p className="audit-message-logs-error">{error}</p>}
        {!isLoading && !error && transmissions.length === 0 && (
          <p className="audit-message-logs-feedback">
            Nenhuma transmissão encontrada para este envio.
          </p>
        )}
        {!isLoading && !error && transmissions.length > 0 && (
          <>
            <div className="audit-message-log-table-wrapper">
              <table className="audit-message-log-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Transmissão</th>
                    <th>Data de envio</th>
                    <th>Usuário</th>
                  </tr>
                </thead>
                <tbody>
                  {transmissions.map((transmission) => (
                    <tr
                      key={transmission.sequence}
                      className={
                        selectedTransmission?.sequence === transmission.sequence
                          ? "is-selected"
                          : ""
                      }
                      onClick={() => setSelectedTransmission(transmission)}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedTransmission(transmission);
                        }
                      }}
                    >
                      <td>
                        <span
                          className={`audit-message-log-status-dot status-${transmission.status}`}
                          title={transmission.status || "Status não informado"}
                        />
                      </td>
                      <td>{transmission.sequence}</td>
                      <td>{formatDateTime(transmission.sent_at)}</td>
                      <td>{transmission.username || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label className="audit-message-log-content-label">
              JSON / retorno da integração
              <textarea
                readOnly
                value={logContent || "Nenhum log disponível para esta transmissão."}
              />
            </label>
          </>
        )}
      </div>
    </AppDialog>
  );
}

export default AuditMessageLogsDialog;
