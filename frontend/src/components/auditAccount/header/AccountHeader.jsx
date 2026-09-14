import './AccountHeader.css';
import AuditReadOnlyMessage from "../../auditReadOnly/AuditReadOnlyMessage";

function AccountHeader({ auditNumber, accountNumber, onBack, isReadOnly = false }) {
  return (
    <div className="page-header audit-account-header">
      <div className="audit-account-header-left">
        <button
          className="back-button"
          type="button"
          onClick={onBack}
        >
          ← Voltar
        </button>

        <h1>
          Auditoria nº {auditNumber}{accountNumber ? ` – Conta nº ${accountNumber}` : ""}
        </h1>
      </div>
      <AuditReadOnlyMessage isReadOnly={isReadOnly} />
    </div>
  );
}

export default AccountHeader;
