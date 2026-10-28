import { useState } from "react";

import { getReadOnlyAuditMessage } from "../../../../../utils/auditEditability";
import BulkItemDiscountDialog from "./BulkItemDiscountDialog";

function BulkItemDiscountActions({
  itemCount,
  revertibleItemCount,
  onApplyDiscount,
  onApplyRelease,
  onRevertDiscount,
  isReadOnly,
  isTotalDiscounted,
  itemChecklist,
  isSaving = false,
}) {
  const [dialogType, setDialogType] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const isBusy = isSaving || isSubmitting || itemChecklist?.isLoading || itemChecklist?.isUpdating;
  const disabled = isReadOnly || isTotalDiscounted || isBusy;
  const title = isReadOnly ? getReadOnlyAuditMessage() : undefined;

  async function confirmDecision(details) {
    if (isReadOnly || isTotalDiscounted || !itemCount || isBusy) return;
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const onApply = dialogType === "S" ? onApplyRelease : onApplyDiscount;
      const response = onApply?.(details);
      if (response && typeof response.then === "function") await response;
      setDialogType(null);
    } catch (error) {
      setSubmitError(
        error.message ||
          `Não foi possível ${dialogType === "S" ? "liberar" : "glosar"} os itens selecionados.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function revertDiscounts() {
    if (isReadOnly || !revertibleItemCount || isBusy) return;
    setIsSubmitting(true);
    setSubmitError("");
    try {
      await onRevertDiscount?.();
    } catch (error) {
      setSubmitError(error.message || "Não foi possível reverter as glosas selecionadas.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {submitError && (
        <p className="bulk-item-action-error" role="alert">
          {submitError}
        </p>
      )}
      {revertibleItemCount > 0 && (
        <button
          type="button"
          className="bulk-item-revert-button"
          onClick={revertDiscounts}
          disabled={disabled}
          title={title}
        >
          {isSubmitting
            ? "Revertendo glosas..."
            : `Reverter glosas selecionadas (${revertibleItemCount})`}
        </button>
      )}
      {itemCount > 0 && (
        <>
          <button
            type="button"
            className="bulk-item-discount-button"
            onClick={() => {
              setSubmitError("");
              setDialogType("N");
            }}
            disabled={disabled}
            title={title}
          >
            {isSubmitting && dialogType === "N"
              ? "Aplicando glosas..."
              : `Glosar selecionados (${itemCount})`}
          </button>
          <button
            type="button"
            className="bulk-item-release-button"
            onClick={() => {
              setSubmitError("");
              setDialogType("S");
            }}
            disabled={disabled}
            title={title}
          >
            {isSubmitting && dialogType === "S"
              ? "Liberando itens..."
              : `Liberar selecionados (${itemCount})`}
          </button>
        </>
      )}
      {dialogType && !isReadOnly && (
        <BulkItemDiscountDialog
          itemCount={itemCount}
          decisionType={dialogType}
          onClose={() => {
            if (!isSubmitting && !isSaving) setDialogType(null);
          }}
          onConfirm={confirmDecision}
          isSaving={isSubmitting || isSaving}
          submitError={submitError}
        />
      )}
    </>
  );
}

export default BulkItemDiscountActions;
