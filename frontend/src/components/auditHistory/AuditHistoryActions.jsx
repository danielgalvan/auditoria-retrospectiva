import AuditReadOnlyMessage from "../auditReadOnly/AuditReadOnlyMessage";

function AuditHistoryActions({ isReadOnly, onBack, onDownloadPdf, onDownloadExcel }) {
  return (
    <nav className="audit-history-actions">
      <button type="button" onClick={onBack}>
        ← Voltar
      </button>
      <button type="button" onClick={() => window.print()}>
        Imprimir
      </button>
      <button type="button" onClick={onDownloadPdf}>
        Exportar PDF
      </button>
      <button type="button" onClick={onDownloadExcel}>
        Exportar Excel
      </button>
      <AuditReadOnlyMessage isReadOnly={isReadOnly} />
    </nav>
  );
}
export default AuditHistoryActions;
