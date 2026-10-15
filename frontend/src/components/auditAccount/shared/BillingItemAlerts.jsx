import OccurrenceAlert from "./OccurrenceAlert";
import { getPendingIssueItemKey } from "../pendingIssues/pendingIssueIdentity";
import { usePendingIssueActions } from "../pendingIssues/usePendingIssueActions";

function BillingItemAlerts({
  item,
  accountNumber,
  onOpenOccurrences,
  contextLabel = "neste item",
}) {
  const { counts, onOpenPendingIssues } = usePendingIssueActions();
  const itemAccountNumber = item.accountNumber ?? accountNumber;
  const itemWithAccount = { ...item, accountNumber: itemAccountNumber };
  const itemKey = getPendingIssueItemKey(item, accountNumber);
  const pendingCount = itemKey ? counts[itemKey] || 0 : 0;
  const pendingLabel = `${pendingCount} ${pendingCount === 1 ? "pendência" : "pendências"} ${contextLabel}`;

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
    </span>
  );
}

export default BillingItemAlerts;
