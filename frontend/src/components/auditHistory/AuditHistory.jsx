import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { AUDIT_STATUS_BY_VALUE } from "../../constants/auditStatuses";
import AppDialog from "../dialog/AppDialog";
import AuditReadOnlyMessage from "../auditReadOnly/AuditReadOnlyMessage";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { getStoredAudit } from "../../utils/auditEditability";
import {
  downloadAuditHistory,
  downloadAuditHistoryPdf,
  getAuditHistory,
} from "../../services/auditHistoryService";
import "./AuditHistory.css";

function AuditHistory() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [history, setHistory] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [expandedProviders, setExpandedProviders] = useState([]);
  const { isReadOnly } = useAuditEditability(auditNumber);
  useEffect(() => {
    getAuditHistory(
      auditNumber,
      location.state?.beneficiaryCode,
    )
      .then(setHistory)
      .catch((error) => {
        console.error("Erro ao carregar histórico:", error);
        setErrorMessage(`Não há dados para exibir para a análise ${auditNumber}.`);
      });
  }, [auditNumber, location.state, navigate]);

  function returnToOrigin() {
    navigate(location.state?.returnPath || "/", { replace: true });
  }

  const totals = useMemo(() => sum(history?.guides ?? []), [history]);
  const providers = useMemo(() => groups(history?.guides ?? []), [history]);
  const analysisStatus = useMemo(() => getStoredAudit(auditNumber)?.status || history?.status, [auditNumber, history?.status]);

  if (errorMessage) {
    return (
      <AppDialog
        title="Dados indisponíveis"
        footer={<button type="button" onClick={returnToOrigin}>Voltar</button>}
      >
        <p>{errorMessage}</p>
      </AppDialog>
    );
  }

  if (!history)
    return <p className="audit-history-feedback">Carregando histórico...</p>;
  return (
    <section className="audit-history">
      <nav className="audit-history-actions">
        <button
          type="button"
          onClick={returnToOrigin}
        >
          ← Voltar
        </button>
        <button type="button" onClick={() => window.print()}>
          Imprimir
        </button>
        <button
          type="button"
          onClick={() => downloadAuditHistoryPdf(auditNumber, location.state?.beneficiaryCode)}
        >
          Exportar PDF
        </button>
        <button type="button" onClick={() => downloadAuditHistory(auditNumber, location.state?.beneficiaryCode)}>
          Exportar Excel
        </button>
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
      </nav>
      <h1>
        Relatório da Análise – Auditoria nº{" "}
        {String(auditNumber).padStart(4, "0")}
      </h1>
      <div className="audit-history-summary">
        <Summary
          label="Valor original total"
          value={currency(totals.original)}
        />
        <Summary
          label="Valor vigente total"
          value={currency(totals.current)}
          variant="final"
        />
        <Summary
          label="Valor glosado total"
          value={currency(totals.discount)}
          variant="discount"
        />
        <Summary label="Qtd. de guias" value={String(history.guides.length)} />
        <Summary label="Qtd. de itens" value={String(totals.items)} />
        <Summary
          label="Status da análise"
          value={analysisStatus}
          variant="status"
        />
      </div>
      <h2>Guias anteriores da análise</h2>
      <div className="audit-history-table-wrap">
        <table className="audit-history-table">
          <thead>
            <tr>
              <th title="Situação da guia">Status</th>
              <th title="Número da conta">Conta</th>
              <th title="Número da guia">Nº guia</th>
              <th title="Prestador">Prestador</th>
              <th title="Data de emissão">Dt. emissão</th>
              <th title="Tipo da guia">Tipo</th>
              <th title="Valor original">Vlr. original</th>
              <th title="Valor vigente">Vlr. vigente</th>
              <th title="Valor glosado">Vlr. glosado</th>
              <th title="Quantidade de itens">Qtd. itens</th>
            </tr>
          </thead>
          <tbody>
            {history.guides.map((guide) => (
              <tr key={guide.accountNumber}>
                <td>
                  {guide.status && <GuideStatusIndicator status={guide.status} />}
                </td>
                <td>{guide.accountNumber}</td>
                <td>{guide.number}</td>
                <td>{guide.provider}</td>
                <td>{guide.issuedDate}</td>
                <td>{guide.type}</td>
                <td>{currency(guide.originalValue)}</td>
                <td className="final">{currency(guide.currentValue)}</td>
                <td className="discount">{currency(guide.discountValue)}</td>
                <td>{guide.itemQuantity ?? "N/A"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="audit-history-provider-section">
        <h2>Detalhamento por prestador</h2>
        <div className="audit-history-providers">
          {providers.map((provider) => (
            <ProviderDetails
              key={provider.name}
              provider={provider}
              expanded={expandedProviders.includes(provider.name)}
              onToggle={() =>
                setExpandedProviders((current) =>
                  current.includes(provider.name)
                    ? current.filter((name) => name !== provider.name)
                    : [...current, provider.name],
                )
              }
            />
          ))}
        </div>
      </section>
      <footer className="audit-history-footer">
        <Summary
          label="Qtd. total de guias"
          value={String(history.guides.length)}
        />
        <Summary
          label="Valor total original"
          value={currency(totals.original)}
        />
        <Summary
          label="Valor total vigente"
          value={currency(totals.current)}
          variant="final"
        />
        <Summary
          label="Valor total glosado"
          value={currency(totals.discount)}
          variant="discount"
        />
      </footer>
    </section>
  );
}
function Summary({ label, value, variant = "" }) {
  const statusColor = AUDIT_STATUS_BY_VALUE[value]?.color || "#a4a4a4";
  const statusTextColor = [
    "Atendimento cancelado",
    "Liberado para fechamento",
    "Atendimento sem auditoria",
    "Aguardando justificativa",
    "Auditoria técnica finalizada",
    "Em etapa anterior à auditoria técnica",
  ].includes(value) ? "#ffffff" : "#172116";

  return (
    <div className={`audit-history-summary-item ${variant}`}>
      <span>{label}</span>
      <strong
        style={variant === "status" ? {
          "--status-color": statusColor,
          "--status-text-color": statusTextColor,
        } : undefined}
      >
        {value}
      </strong>
    </div>
  );
}
function ProviderDetails({ provider, expanded, onToggle }) {
  return (
    <article
      className={`audit-history-provider${expanded ? " is-expanded" : ""}`}
    >
      <button
        type="button"
        className="audit-history-provider-header"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <span>
          <b className="provider-arrow">›</b> <strong>{provider.name}</strong>{" "}
          <em>
            {provider.guides.length}{" "}
            {provider.guides.length === 1 ? "guia" : "guias"}
          </em>
        </span>
        <span>
          Original: {currency(provider.totals.original)} | Vigente:{" "}
          {currency(provider.totals.current)} | Glosa:{" "}
          {currency(provider.totals.discount)}
        </span>
      </button>
      {expanded && (
        <div className="audit-history-provider-table-wrap">
          <table className="audit-history-table audit-history-provider-table">
            <thead>
              <tr>
                <th title="Número da guia">Nº guia</th>
                <th title="Tipo da guia">Tipo</th>
                <th title="Data de emissão">Dt. emissão</th>
                <th title="Valor original">Vlr. original</th>
                <th title="Valor vigente">Vlr. vigente</th>
                <th title="Valor glosado">Vlr. glosado</th>
                <th title="Quantidade de itens">Qtd. itens</th>
              </tr>
            </thead>
            <tbody>
              {provider.guides.map((guide) => (
                <tr key={guide.number}>
                  <td>{guide.number}</td>
                  <td>{guide.type}</td>
                  <td>{guide.issuedDate}</td>
                  <td>{currency(guide.originalValue)}</td>
                  <td className="final">{currency(guide.currentValue)}</td>
                  <td className="discount">{currency(guide.discountValue)}</td>
                  <td>{guide.itemQuantity ?? "N/A"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
function sum(guides) {
  return guides.reduce(
    (a, g) => ({
      original: a.original + (Number(g.originalValue) || 0),
      current: a.current + (Number(g.currentValue) || 0),
      discount: a.discount + (Number(g.discountValue) || 0),
      items: a.items + (Number(g.itemQuantity) || 0),
    }),
    { original: 0, current: 0, discount: 0, items: 0 },
  );
}
function groups(guides) {
  return Object.values(
    guides.reduce((a, guide) => {
      const group = a[guide.provider] ?? { name: guide.provider, guides: [] };
      group.guides.push(guide);
      a[guide.provider] = group;
      return a;
    }, {}),
  ).map((group) => ({ ...group, totals: sum(group.guides) }));
}
function currency(value) {
  if (value === null || value === undefined) return "N/A";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function GuideStatusIndicator({ status }) {
  const color = AUDIT_STATUS_BY_VALUE[status]?.color || "#a4a4a4";

  return (
    <span
      className="audit-status-indicator"
      style={{ "--status-color": color }}
      title={status}
      aria-label={status}
    />
  );
}
export default AuditHistory;
