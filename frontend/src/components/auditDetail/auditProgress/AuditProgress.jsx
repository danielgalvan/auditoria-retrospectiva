import "./AuditProgress.css";

function AuditProgress() {
  return (
    <section className="audit-progress-grid">
      <ProgressCard title="Auditoria de enfermagem" />
      <ProgressCard title="Auditoria médica" />
    </section>
  );
}

function ProgressCard({ title }) {
  return (
    <section className="progress-card">
      <h2>{title}</h2>

      <div className="progress-track">
        <span />
      </div>

      <p>Concluída — 100%</p>
    </section>
  );
}

export default AuditProgress;