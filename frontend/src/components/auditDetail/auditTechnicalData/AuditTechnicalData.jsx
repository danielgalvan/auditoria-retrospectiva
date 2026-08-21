import "./AuditTechnicalData.css";

function AuditTechnicalData({ audit }) {
  return (
    <section className="audit-technical-data detail-card">
      <h2>Dados da auditoria técnica</h2>

      <div>
        <DataRow
          label="Nº auditoria"
          value={audit.nrSeqAnalise}
        />

        <DataRow
          label="Status"
          value={audit.status}
          status
        />

        <DataRow
          label="Período"
          value={`${audit.startDate} – ${audit.endDate}`}
        />

        <DataRow
          label="Valor conta"
          value={audit.estimatedValue}
        />

        <DataRow
          label="Valor vigente"
          value={audit.currentValue}
        />

        <DataRow
          label="Valor glosado"
          value={audit.auditedValue}
          emphasis="danger"
        />

        <DataRow
          label="Auditor"
          value={audit.responsible}
        />
      </div>
    </section>
  );
}

function DataRow({ label, value, status, emphasis }) {
  return (
    <div className="audit-technical-data-row">
      <span>{label}</span>

      {status ? (
        <strong className="audit-status">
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
