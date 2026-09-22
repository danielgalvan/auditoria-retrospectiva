import "./AccountHeader.css";
import AuditReadOnlyMessage from "../../auditReadOnly/AuditReadOnlyMessage";

function AccountHeader({
  auditNumber,
  accountNumber,
  onBack,
  isReadOnly = false,
  isDetailsExpanded = true,
  onToggleDetails,
}) {
  return (
    <div className="page-header audit-account-header">
      <div className="audit-account-header-left">
        <button className="back-button" type="button" onClick={onBack}>
          ← Voltar
        </button>

        <h1>
          Auditoria nº {auditNumber}
          {accountNumber ? ` – Conta nº ${accountNumber}` : ""}
        </h1>
      </div>
      <div className="audit-account-header-actions">
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
        <button
          type="button"
          className="audit-account-details-toggle"
          aria-expanded={isDetailsExpanded}
          aria-controls="audit-account-details"
          onClick={onToggleDetails}
        >
          {isDetailsExpanded ? "Ocultar detalhes" : "Expandir detalhes"}
        </button>
      </div>
    </div>
  );
}

export default AccountHeader;
