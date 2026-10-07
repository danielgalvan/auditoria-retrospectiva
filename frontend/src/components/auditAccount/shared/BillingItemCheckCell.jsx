import { getBillingItemCheckReference } from "../useAuditItemChecklist";

function BillingItemCheckCell({
  item,
  checkedByKey,
  onToggle,
  isLoading = false,
  hasError = false,
  isUpdating = false,
  isReadOnly = false,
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
  return (
    <td className="billing-item-check-cell">
      <input
        type="checkbox"
        aria-label={`Conferido: item ${itemName}`}
        checked={checkedByKey.get(key) === true}
        disabled={isReadOnly || isLoading || hasError || isUpdating}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => onToggle?.(item, event.target.checked)}
      />
    </td>
  );
}

export default BillingItemCheckCell;
