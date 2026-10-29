import { openAuditAccountProtocolWindow } from "./auditAccountProtocolWindow";

function BillingAccountProtocolButton({ auditNumber, accountNumber, protocolNumber }) {
  if (!auditNumber || !accountNumber || !String(protocolNumber || "").trim()) return null;

  return (
    <button
      type="button"
      className="billing-item-info-alert billing-item-protocol-alert"
      aria-label={`Protocolo da conta ${accountNumber}`}
      title="Consultar protocolo desta conta"
      onClick={(event) => {
        event.stopPropagation();
        openAuditAccountProtocolWindow(auditNumber, accountNumber);
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M4 2.8h8l4 4v10.4H4z" />
        <path d="M12 2.8v4h4M7 10h6M7 13h4" />
        <circle cx="14.5" cy="14.5" r="2.2" />
      </svg>
    </button>
  );
}

export default BillingAccountProtocolButton;
