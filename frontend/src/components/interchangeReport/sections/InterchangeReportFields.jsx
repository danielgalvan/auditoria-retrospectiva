export function Block({ n, title, action, children, className = "" }) {
  return (
    <section className={`report-block ${className}`.trim()}>
      <div className="report-block-header">
        <h2>
          <span>{n}</span>
          {title}
        </h2>
        {action}
      </div>
      <div className="report-grid">{children}</div>
    </section>
  );
}

export function Field({ label, hint, children, className = "" }) {
  return (
    <label className={className}>
      <small title={hint}>{label}</small>
      {children}
    </label>
  );
}

export function LimitedTextarea({ value, onChange }) {
  return (
    <div className="report-character-counter">
      <textarea
        className="report-justification-textarea"
        value={value}
        maxLength={4000}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Máx. 4000 caracteres"
      />
      <small aria-live="polite">{value.length.toLocaleString("pt-BR")} / 4.000 caracteres</small>
    </div>
  );
}
