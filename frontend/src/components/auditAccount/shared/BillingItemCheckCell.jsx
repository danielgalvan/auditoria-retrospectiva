import { getBillingItemCheckReference } from "../checklist/useAuditItemChecklist";
import { useBillingItemChecklistContext } from "../checklist/useBillingItemChecklistContext";

function BillingItemCheckCell({
  item,
  checkedByKey,
  onToggle,
  isLoading = false,
  hasError = false,
  isUpdating = false,
  isReadOnly = false,
  isTotalDiscounted = false,
}) {
  const { explicitlySetByKey = new Set() } = useBillingItemChecklistContext();
  const reference = getBillingItemCheckReference(item);
  if (!reference) {
    return (
      <td className="billing-item-check-cell" title="Este item não participa da conferência.">
        —
      </td>
    );
  }

  const key = `${reference.itemType}:${reference.sourceId}`;
  const itemName = item.number || item.id || "sem código";
  const isItemDiscounted = Number(item.discountedItemQuantity) > 0;
  const isAutomaticallyChecked = isTotalDiscounted || isItemDiscounted;
  const isManuallyChecked = explicitlySetByKey.has(key);
  return (
    <td className="billing-item-check-cell">
      <input
        type="checkbox"
        aria-label={`Conferido: item ${itemName}`}
        checked={isManuallyChecked ? checkedByKey.get(key) === true : isAutomaticallyChecked}
        disabled={isReadOnly || isLoading || hasError || isUpdating}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => onToggle?.(item, event.target.checked)}
      />
    </td>
  );
}

export default BillingItemCheckCell;
