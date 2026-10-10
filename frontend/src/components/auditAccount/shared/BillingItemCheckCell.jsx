import { getBillingItemCheckReference } from "../checklist/useAuditItemChecklist";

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
  const isLockedByDiscount = isTotalDiscounted || isItemDiscounted;
  const title = isTotalDiscounted
    ? "Reverta a glosa total para desmarcar a conferência."
    : isItemDiscounted
      ? "Reverta a glosa do item para desmarcar a conferência."
      : undefined;
  return (
    <td className="billing-item-check-cell">
      <input
        type="checkbox"
        aria-label={`Conferido: item ${itemName}`}
        checked={isLockedByDiscount || checkedByKey.get(key) === true}
        disabled={isReadOnly || isLoading || hasError || isUpdating || isLockedByDiscount}
        title={title}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => onToggle?.(item, event.target.checked)}
      />
    </td>
  );
}

export default BillingItemCheckCell;
