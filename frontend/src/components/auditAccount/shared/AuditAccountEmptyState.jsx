import "./AuditAccountEmptyState.css";

function AuditAccountEmptyState({ children, label }) {
  return (
    <section className="audit-account-empty-panel" aria-label={label}>
      <p className="audit-account-empty-state" role="status">
        {children}
      </p>
    </section>
  );
}

export default AuditAccountEmptyState;
