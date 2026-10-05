import "./AccountHeader.css";
import AuditReadOnlyMessage from "../../auditReadOnly/AuditReadOnlyMessage";

function AccountHeader({
  auditNumber,
  accountNumber,
  audit,
  onBack,
  isReadOnly = false,
  isDetailsExpanded = true,
  detailsPreferenceError = "",
  onToggleDetails,
}) {
  const accountPeriod = [audit?.periodStart, audit?.periodEnd].filter(Boolean).join("–") || "—";
  const accountSummary = [
    { label: "Nº lote", value: audit?.batch || "—" },
    { label: "Valor conta", value: audit?.releasedValue || "—" },
    { label: "Período", value: accountPeriod },
    { label: "Nº carteirinha", value: audit?.cardNumber || "—" },
    { label: "Beneficiário", value: audit?.beneficiary || "—" },
  ];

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
      {!isDetailsExpanded && (
        <div className="audit-account-header-summary" role="group" aria-label="Resumo da conta">
          {accountSummary.map(({ label, value }) => (
            <div className="audit-account-summary-item" key={label} title={`${label}: ${value}`}>
              <span className="audit-account-summary-label">{label}</span>
              <strong className="audit-account-summary-value">{value}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="audit-account-header-actions">
        <AuditReadOnlyMessage isReadOnly={isReadOnly} />
        {detailsPreferenceError && (
          <span className="audit-account-details-preference-error" role="status">
            {detailsPreferenceError}
          </span>
        )}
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
