import { useEffect, useRef } from "react";

import { getBillingItemSelectionKey } from "./billingItemSelectionContext";
import { useBillingItemSelection } from "./useBillingItemSelection";

function BillingItemSelectAllCheckbox({
  items,
  accountNumber,
  isReadOnly = false,
  ariaLabel = "Selecionar todos os itens",
  title = ariaLabel,
}) {
  const { isSelected, toggleItems } = useBillingItemSelection();
  const checkboxRef = useRef(null);
  const selectableItems = items
    .filter((item) => item?.id && (Number(item.billedQuantity) || 0) > 0)
    .map((item) => ({ ...item, accountNumber: accountNumber ?? item.accountNumber }));
  const selectedCount = selectableItems.filter((item) =>
    isSelected(getBillingItemSelectionKey(item, item.accountNumber)),
  ).length;
  const allSelected = selectableItems.length > 0 && selectedCount === selectableItems.length;
  const isIndeterminate = selectedCount > 0 && !allSelected;

  useEffect(() => {
    if (checkboxRef.current) checkboxRef.current.indeterminate = isIndeterminate;
  }, [isIndeterminate]);

  return (
    <input
      ref={checkboxRef}
      type="checkbox"
      aria-label={ariaLabel}
      title={title}
      checked={allSelected}
      disabled={isReadOnly || selectableItems.length === 0}
      onChange={() => toggleItems(selectableItems, accountNumber)}
    />
  );
}

export default BillingItemSelectAllCheckbox;
