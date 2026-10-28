function AuditDetailDataRow({ className, label, hint, children }) {
  return (
    <div className={className}>
      <span title={hint}>{label}</span>
      {children}
    </div>
  );
}

export default AuditDetailDataRow;
