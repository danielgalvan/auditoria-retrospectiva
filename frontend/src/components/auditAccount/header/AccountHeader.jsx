import './AccountHeader.css';

function AccountHeader({ auditNumber, onBack }) {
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

        <h1>Auditar Conta – nº {auditNumber}</h1>
      </div>
    </div>
  );
}

export default AccountHeader;
