import { useItemHistoryActions } from "../occurrences/itemHistoryActionsContextValue.js";

function BillingItemHistoryButton({ item, accountNumber }) {
  const { onOpenItemHistory } = useItemHistoryActions();
  const hasItemReference = Boolean(
    item?.procedureParticipantId || item?.materialAccountId || item?.procedureAccountId,
  );
  const itemWithAccount = {
    ...item,
    accountNumber: item.accountNumber ?? accountNumber,
  };
  const itemLabel = item.participantName || item.type || item.number || "";

  return (
    <button
      type="button"
      className="billing-item-info-alert billing-item-history-alert"
      aria-label={`Histórico do item ${itemLabel}`}
      title="Visualizar histórico do item"
      disabled={!onOpenItemHistory || !hasItemReference}
      onClick={(event) => {
        event.stopPropagation();
        onOpenItemHistory?.(itemWithAccount);
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M3.1 6.1V2.8m0 3.3h3.4M3.4 6.1a7.1 7.1 0 1 1-1 4.7" />
        <path d="M10 5.8v4.5l3 1.8" />
      </svg>
    </button>
  );
}

export default BillingItemHistoryButton;
