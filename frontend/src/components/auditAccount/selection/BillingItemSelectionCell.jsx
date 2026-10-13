import { canSelectBillingItem, getBillingItemSelectionKey } from "./billingItemSelectionContext";
import { useBillingItemSelection } from "./useBillingItemSelection";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

function BillingItemSelectionCell({ item, accountNumber, isReadOnly, isTotalDiscounted }) {
  const { isSelected, toggleItem } = useBillingItemSelection();
  const key = getBillingItemSelectionKey(item, accountNumber);
  const selected = isSelected(key);
  const isSelectable = canSelectBillingItem(item, isReadOnly, isTotalDiscounted);
  const isDisabled = !selected && !isSelectable;
  const itemCode = item.number || item.id || "sem código";
  const itemDescription = item.type || item.procedureDescription || item.description || "item";
  const title = selected
    ? undefined
    : isReadOnly
      ? getReadOnlyAuditMessage()
      : isTotalDiscounted
        ? "Reverta a Glosa Total para selecionar itens."
        : !item.id
          ? "O item não possui identificador para ação em lote."
          : !isSelectable && (Number(item.billedQuantity) || 0) <= 0
            ? "O item não possui quantidade para glosa ou reversão."
            : undefined;

  return (
    <td className="billing-item-selection-cell">
      <input
        type="checkbox"
        aria-label={`Selecionar item ${itemCode} (${itemDescription}) para glosa ou reversão`}
        checked={selected}
        disabled={isDisabled}
        title={title}
        onClick={(event) => event.stopPropagation()}
        onChange={() => toggleItem(item, accountNumber)}
      />
    </td>
  );
}

export default BillingItemSelectionCell;
