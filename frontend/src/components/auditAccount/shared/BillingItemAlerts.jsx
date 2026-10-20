import OccurrenceAlert from "./OccurrenceAlert";
import { getPendingIssueItemKey } from "../pendingIssues/pendingIssueIdentity";
import { usePendingIssueActions } from "../pendingIssues/usePendingIssueActions";
import { useAuditOccurrenceProtocolActions } from "../occurrences/useAuditOccurrenceProtocols";
import { getMatchingProtocolOccurrences } from "../../../utils/occurrenceProtocols";

function BillingItemAlerts({
  item,
  accountNumber,
  onOpenOccurrences,
  contextLabel = "neste item",
}) {
  const { counts, onOpenPendingIssues } = usePendingIssueActions();
  const { protocols, onOpenProtocol } = useAuditOccurrenceProtocolActions();
  const itemAccountNumber = item.accountNumber ?? accountNumber;
  const itemWithAccount = { ...item, accountNumber: itemAccountNumber };
  const itemKey = getPendingIssueItemKey(item, accountNumber);
  const pendingCount = itemKey ? counts[itemKey] || 0 : 0;
  const pendingLabel = `${pendingCount} ${pendingCount === 1 ? "pendência" : "pendências"} ${contextLabel}`;
  const matchingProtocols = getMatchingProtocolOccurrences(item, protocols);

  return (
    <span className="billing-item-alert-actions">
      <OccurrenceAlert
        count={item.occurrenceCount}
        contextLabel={contextLabel}
        onClick={onOpenOccurrences ? () => onOpenOccurrences(itemWithAccount) : undefined}
      />
      <button
        type="button"
        className="billing-item-pending-alert"
        aria-label={`Registrar pendência: ${pendingLabel}`}
        title={`${pendingLabel}. Clique para registrar ou gerenciar.`}
        onClick={(event) => {
          event.stopPropagation();
          onOpenPendingIssues?.(itemWithAccount);
        }}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M3 3.2h14v9.7H9l-4 3v-3H3z" />
          <path d="M10 5.9v4.4m-2.2-2.2h4.4" />
        </svg>
      </button>
      {matchingProtocols.length > 0 && (
        <button
          type="button"
          className="billing-item-info-alert billing-item-protocol-alert"
          aria-label={`Protocolo do item ${item.type || item.number || ""}`}
          title="Consultar Protocolo do Item"
          onClick={(event) => {
            event.stopPropagation();
            onOpenProtocol?.(itemWithAccount, matchingProtocols);
          }}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M4 2.8h8l4 4v10.4H4z" />
            <path d="M12 2.8v4h4M7 10h6M7 13h4" />
            <circle cx="14.5" cy="14.5" r="2.2" />
          </svg>
        </button>
      )}
      <button
        type="button"
        className="billing-item-info-alert"
        aria-label={`Observações do item ${item.type || item.number || ""}`}
        title="Visualizar observações do item"
        disabled
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M4 2.8h8l4 4v10.4H4z" />
          <path d="M12 2.8v4h4M7 10h6M7 13h6" />
        </svg>
      </button>
      <button
        type="button"
        className="billing-item-info-alert"
        aria-label={`Parecer do item ${item.type || item.number || ""}`}
        title="Visualizar parecer do item"
        disabled
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M3 3.5h14v10H9l-4 3v-3H3z" />
          <path d="M6.5 7h7M6.5 10h5" />
        </svg>
      </button>
    </span>
  );
}

export default BillingItemAlerts;
