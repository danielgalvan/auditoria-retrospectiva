import { AUDIT_STATUS_BY_VALUE } from "../../../constants/auditStatuses";
import "./AuditTechnicalData.css";

function AuditTechnicalData({ data }) {
  return (
    <section className="audit-technical-data detail-card">
      <h2>Dados da auditoria técnica</h2>

      <div>
        <DataRow
          label="Nº auditoria"
          value={data?.auditNumber}
          hint="Número da auditoria"
        />

        <DataRow
          label="Status"
          value={data?.status}
          status
        />

        <DataRow
          label="Período"
          value={`${data?.periodStart || "—"} – ${data?.periodEnd || "—"}`}
        />

        <DataRow
          label="Valor apresentado"
          value={data?.amountPresented}
        />

        <DataRow
          label="Valor calculado"
          value={data?.amountCalculated}
        />

        <DataRow
          label="Valor de glosa"
          value={data?.amountDiscounted}
          emphasis="danger"
        />

        <DataRow
          label="Valor liberado"
          value={data?.amountReleased}
        />

        <DataRow
          label="Auditor"
          value={data?.auditor}
        />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint, status, emphasis }) {
  const statusColor = AUDIT_STATUS_BY_VALUE[value]?.color || "#a4a4a4";
  const statusTextColor = [
    "Atendimento cancelado",
    "Liberado para fechamento",
    "Atendimento sem auditoria",
    "Aguardando justificativa",
  ].includes(value) ? "#ffffff" : "#172116";

  return (
    <div className="audit-technical-data-row">
      <span title={hint}>{label}</span>

      {status ? (
        <strong
          className="audit-status"
          style={{ "--status-color": statusColor, "--status-text-color": statusTextColor }}
          title={value || "Não informado"}
        >
          {value}
        </strong>
      ) : (
        <strong className={emphasis ? `value-${emphasis}` : ""}>
          {value}
        </strong>
      )}
    </div>
  );
}

export default AuditTechnicalData;
