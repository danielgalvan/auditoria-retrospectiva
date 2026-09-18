import { useEffect, useState } from "react";

import { getAuditOccurrences } from "../../../services/auditOccurrencesService";
import "./PendingIssues.css";

const STATUS_LEGEND = [
  { label: "Pendente", color: "#f2b600" },
  { label: "Analisada e Ativa", color: "#b941f5" },
  { label: "Analisada e Inativa", color: "#a4a4a4" },
  { label: "Informativa", color: "#1684cd" },
  { label: "Sem fluxo", color: "#ff8b13" },
  { label: "Pendente de análise", color: "#ffe353" },
];

function getStatusColor(status) {
  const normalizedStatus = String(status)
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (normalizedStatus.startsWith("pendente de")) return "#ffe353";

  return (
    STATUS_LEGEND.find(
      (item) => item.label.toLocaleLowerCase("pt-BR") === String(status).toLocaleLowerCase("pt-BR"),
    )?.color || "#a4a4a4"
  );
}

function PendingIssues({ auditNumber, accountNumber }) {
  const [occurrences, setOccurrences] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(accountNumber));
  const [error, setError] = useState("");
  const [isLegendOpen, setIsLegendOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadOccurrences() {
      if (!auditNumber || !accountNumber) {
        if (active) {
          setOccurrences([]);
          setIsLoading(false);
        }
        return;
      }

      try {
        const response = await getAuditOccurrences(auditNumber, accountNumber);
        if (active) setOccurrences(response.occurrences || []);
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadOccurrences();
    return () => {
      active = false;
    };
  }, [accountNumber, auditNumber]);

  return (
    <aside className="pending-issues" aria-label="Ocorrências da conta">
      <div className="pending-issues-box">
        <div className="pending-issues-header">
          <h2>⚠&ensp;Pendências ({occurrences.length})</h2>
          <div className="pending-issues-legend">
            <button type="button" onClick={() => setIsLegendOpen((open) => !open)}>
              Mostrar legendas
            </button>
            {isLegendOpen && (
              <div className="pending-issues-legend-popover">
                {STATUS_LEGEND.map((item) => (
                  <span key={item.label}>
                    <i style={{ "--status-color": item.color }} />
                    {item.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        {isLoading && <p>Carregando ocorrências...</p>}
        {error && <p className="pending-issues-error">{error}</p>}
        {!isLoading && !error && occurrences.length === 0 && (
          <p>Não há pendências para esta conta.</p>
        )}
        {!isLoading && !error && occurrences.length > 0 && (
          <ul>
            {occurrences.map((occurrence, index) => (
              <li key={`${occurrence.status}-${occurrence.description}-${index}`}>
                <i
                  className="pending-issues-status"
                  style={{ "--status-color": getStatusColor(occurrence.status) }}
                  title={occurrence.status}
                />
                <span>{occurrence.description}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

export default PendingIssues;
