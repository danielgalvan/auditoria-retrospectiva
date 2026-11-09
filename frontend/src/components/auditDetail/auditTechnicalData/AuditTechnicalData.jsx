import { AUDIT_STATUS_BY_VALUE } from "../../../constants/auditStatuses";
import AuditDetailDataRow from "../shared/AuditDetailDataRow";
import { displayValue } from "../../../utils/displayValue";
import "./AuditTechnicalData.css";

const STAGE_STATUS_COLORS = {
  "Em análise da Enfermagem": { background: "#f0f6fd", foreground: "#295987" },
  "Em análise médica": { background: "#f6f2fc", foreground: "#654b8e" },
};

const WHITE_TEXT_STATUSES = new Set([
  "Atendimento cancelado",
  "Liberado para fechamento",
  "Atendimento sem auditoria",
  "Aguardando justificativa",
]);

function AuditTechnicalData({ data }) {
  return (
    <section className="audit-technical-data detail-card">
      <h2>Dados da auditoria técnica</h2>

      <div>
        <DataRow label="Nº auditoria" value={data?.auditNumber} hint="Número da auditoria" />

        <DataRow label="Status" value={data?.status} status />

        <DataRow
          label="Período"
          value={
            data?.periodStart || data?.periodEnd
              ? `${data?.periodStart || "—"} – ${data?.periodEnd || "—"}`
              : "—"
          }
        />

        <DataRow label="Valor calculado" value={data?.amountCalculated} />

        <DataRow label="Valor de glosa" value={data?.amountDiscounted} emphasis="danger" />

        <DataRow label="Valor liberado" value={data?.amountReleased} />

        <DataRow label="Auditor" value={data?.auditor} />
      </div>
    </section>
  );
}

function DataRow({ label, value, hint, status, emphasis }) {
  const stageColors = STAGE_STATUS_COLORS[value];
  const statusColor = stageColors?.background || AUDIT_STATUS_BY_VALUE[value]?.color || "#a4a4a4";
  const statusTextColor =
    stageColors?.foreground || (WHITE_TEXT_STATUSES.has(value) ? "#ffffff" : "#172116");

  return (
    <AuditDetailDataRow className="audit-technical-data-row" label={label} hint={hint}>
      {status ? (
        <strong
          className="audit-status"
          style={{ "--status-color": statusColor, "--status-text-color": statusTextColor }}
          title={displayValue(value)}
        >
          {displayValue(value)}
        </strong>
      ) : (
        <strong className={emphasis ? `value-${emphasis}` : ""}>{displayValue(value)}</strong>
      )}
    </AuditDetailDataRow>
  );
}

export default AuditTechnicalData;
