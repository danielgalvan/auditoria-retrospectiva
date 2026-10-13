import { useState } from "react";

import { getReadOnlyAuditMessage } from "../../../../../utils/auditEditability";
import BulkItemDiscountDialog from "./BulkItemDiscountDialog";

function BulkItemDiscountActions({
  itemCount,
  revertibleItemCount,
  onApplyDiscount,
  onRevertDiscount,
  isReadOnly,
  isTotalDiscounted,
  itemChecklist,
}) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const isBusy = itemChecklist?.isLoading || itemChecklist?.isUpdating;
  const disabled = isReadOnly || isTotalDiscounted || isBusy;
  const title = isReadOnly ? getReadOnlyAuditMessage() : undefined;

  async function confirmDiscount(details) {
    if (isReadOnly || isTotalDiscounted || !itemCount || isBusy) return;
    setIsDialogOpen(false);
    await onApplyDiscount?.(details);
  }

  async function revertDiscounts() {
    if (isReadOnly || !revertibleItemCount || isBusy) return;
    await onRevertDiscount?.();
  }

  return (
    <>
      {revertibleItemCount > 0 && (
        <button
          type="button"
          className="bulk-item-revert-button"
          onClick={revertDiscounts}
          disabled={disabled}
          title={title}
        >
          Reverter glosas selecionadas ({revertibleItemCount})
        </button>
      )}
      {revertibleItemCount === 0 && itemCount > 0 && (
        <button
          type="button"
          className="bulk-item-discount-button"
          onClick={() => setIsDialogOpen(true)}
          disabled={disabled}
          title={title}
        >
          Glosar selecionados ({itemCount})
        </button>
      )}
      {isDialogOpen && !isReadOnly && (
        <BulkItemDiscountDialog
          itemCount={itemCount}
          onClose={() => setIsDialogOpen(false)}
          onConfirm={confirmDiscount}
        />
      )}
    </>
  );
}

export default BulkItemDiscountActions;
