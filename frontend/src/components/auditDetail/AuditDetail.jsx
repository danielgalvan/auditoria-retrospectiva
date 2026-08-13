import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

// Component responsável por carregar e apresentar os detalhes da auditoria.
import { getAuditBillingItems, getAudits } from "../../services/auditService";
import "./AuditDetail.css";

function AuditDetail() {
  const navigate = useNavigate();
  const { auditNumber } = useParams();
  const [audit, setAudit] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadAuditDetail() {
      try {
        const [audits, items] = await Promise.all([
          getAudits(),
          getAuditBillingItems(auditNumber),
        ]);

        setAudit(audits.find((item) => String(item.number) === auditNumber) ?? null);
        setBillingItems(items);
      } catch (error) {
        console.error("Erro ao carregar detalhes da auditoria:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadAuditDetail();
  }, [auditNumber]);

  if (isLoading) {
    return <p className="audit-detail-feedback">Carregando auditoria...</p>;
  }

  if (!audit) {
    return <p className="audit-detail-feedback">Auditoria não encontrada.</p>;
  }

  return (
    <div className="audit-detail">
      <div className="page-header audit-detail-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
        >
          ← Voltar
        </button>

        <h1>Auditoria – nº {auditNumber}</h1>
      </div>

      <section className="audit-detail-data-grid">
        <DetailCard title="Dados da auditoria técnica">
          <DataRow label="Nº auditoria" value={audit.number} />
          <DataRow label="Status" value={audit.status} status={audit.status} />
          <DataRow label="Período" value={`${audit.startDate} – ${audit.endDate}`} />
          <DataRow label="Valor conta" value={audit.estimatedValue} />
          <DataRow label="Valor vigente" value={audit.currentValue} />
          <DataRow label="Valor glosado" value={audit.auditedValue} emphasis="danger" />
          <DataRow label="Auditor" value={audit.responsible} />
        </DetailCard>

        <DetailCard title="Dados do beneficiário">
          <DataRow label="Beneficiário" value="Informar Valor" />
          <DataRow label="Idade" value="Informar Valor" />
          <DataRow label="Sexo" value="Informar Valor" />
          <DataRow label="Tipo acomodação" value="Informar Valor" />
        </DetailCard>

        <DetailCard title="Dados do lote de faturamento">
          <DataRow label="Número" value={audit.batch} />
          <DataRow label="Prestador" value={audit.provider} />
          <DataRow label="Autorização" value="Informar Valor" />
          <DataRow label="Dt. faturamento" value={audit.receivedDate} />
          <DataRow label="Dt. início fat." value={audit.startDate} />
          <DataRow label="Dt. fim fat." value={audit.endDate} />
          <DataRow label="Telefone" value="Informar Valor" />
          <DataRow label="E-mail" value="Informar Valor" />
          <DataRow label="Usuário cadastro" value="Informar Valor" />
        </DetailCard>
      </section>

      <section className="audit-progress-grid">
        <ProgressCard title="Auditoria de enfermagem" />
        <ProgressCard title="Auditoria médica" />
      </section>

      <section className="billing-items-card">
        <div className="billing-items-header">
          <h2>Itens faturados</h2>
          <button type="button" className="refresh-button">↻ Atualizar</button>
        </div>

        <div className="billing-items-table-container">
          <table className="billing-items-table">
            <thead>
              <tr>
                <th>Avisos</th>
                <th>Nº</th>
                <th>Lote</th>
                <th>Tipo</th>
                <th>Prestador</th>
                <th>Vlr. original</th>
                <th>Vlr. vigente</th>
                <th>Vlr. glosado</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {billingItems.map((item) => (
                <tr key={item.number}>
                  <td className={`notice-cell ${item.notice}`}>{getNoticeIcon(item.notice)}</td>
                  <td>{item.number}</td>
                  <td>{item.batch}</td>
                  <td>{item.type}</td>
                  <td>{item.provider}</td>
                  <td>{item.originalValue}</td>
                  <td>{item.currentValue}</td>
                  <td className={item.auditedValue === "R$ 0,00" ? "" : "discount-value"}>{item.auditedValue}</td>
                  <td><button type="button" className="item-action" aria-label={`Abrir item ${item.number}`}>◫</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function DetailCard({ title, children }) {
  return (
    <section className="detail-card">
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function DataRow({ label, value, status, emphasis }) {
  return (
    <div className="detail-data-row">
      <span>{label}</span>
      {status ? (
        <strong className="audit-status">{value}</strong>
      ) : (
        <strong className={emphasis ? `value-${emphasis}` : ""}>{value}</strong>
      )}
    </div>
  );
}

function ProgressCard({ title }) {
  return (
    <section className="progress-card">
      <h2>{title}</h2>
      <div className="progress-track"><span /></div>
      <p>Concluída — 100%</p>
    </section>
  );
}

function getNoticeIcon(notice) {
  if (notice === "warning") return "⚠";
  if (notice === "error") return "⊗";
  return "";
}

export default AuditDetail;
