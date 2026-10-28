import { useItemOpinionsActions } from "../occurrences/itemOpinionsActionsContextValue.js";

function BillingItemOpinionButton({ item, accountNumber }) {
  const { onOpenItemOpinions } = useItemOpinionsActions();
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
      className="billing-item-info-alert"
      aria-label={`Parecer do item ${itemLabel}`}
      title="Visualizar parecer do item"
      disabled={!onOpenItemOpinions || !hasItemReference}
      onClick={(event) => {
        event.stopPropagation();
        onOpenItemOpinions?.(itemWithAccount);
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M3 3.5h14v10H9l-4 3v-3H3z" />
        <path d="M6.5 7h7M6.5 10h5" />
      </svg>
    </button>
  );
}

export default BillingItemOpinionButton;
