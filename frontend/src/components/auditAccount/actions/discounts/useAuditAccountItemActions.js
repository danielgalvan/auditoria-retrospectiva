import { useRef, useState } from "react";

import useAuditAccountBatchCompletion from "./useAuditAccountBatchCompletion";
import useAuditAccountBulkItemActions from "./useAuditAccountBulkItemActions";
import useAuditAccountSingleItemActions from "./useAuditAccountSingleItemActions";

export function useAuditAccountItemActions({
  auditNumber,
  billingBatchJobs,
  billingGeneralItems,
  billingTransactionId,
  defaultReleaseMotiveId,
  discounts,
  isReadOnly,
  itemChecklist,
  refreshAudit,
  selectedItemsToDiscount,
  selectedItemsToRevert,
  selectedDiscountItem,
  setSelectedDiscountItem,
  unselectBulkItem,
  unselectBulkItems,
}) {
  const operationInFlight = useRef(false);
  const [isSavingItemGlosa, setIsSavingItemGlosa] = useState(false);
  const [itemGlosaError, setItemGlosaError] = useState("");

  useAuditAccountBatchCompletion({ auditNumber, billingBatchJobs, discounts, refreshAudit });

  const sharedOptions = {
    auditNumber,
    billingTransactionId,
    defaultReleaseMotiveId,
    discounts,
    isReadOnly,
    operationInFlightRef: operationInFlight,
    setIsSavingItemGlosa,
  };
  const bulkActions = useAuditAccountBulkItemActions({
    ...sharedOptions,
    billingGeneralItems,
    selectedItemsToDiscount,
    selectedItemsToRevert,
    unselectBulkItems,
  });
  const singleItemActions = useAuditAccountSingleItemActions({
    ...sharedOptions,
    itemChecklist,
    refreshAudit,
    selectedDiscountItem,
    setSelectedDiscountItem,
    unselectBulkItem,
    setItemGlosaError,
  });

  function handleDiscountItemAction(item) {
    if (operationInFlight.current) return;
    setItemGlosaError("");
    if (item.revertDiscount) {
      void singleItemActions.handleItemDiscountReversal(item);
      return;
    }
    discounts.handleItemAction(item);
  }

  return {
    isSavingItemGlosa,
    itemGlosaError,
    setItemGlosaError,
    ...bulkActions,
    ...singleItemActions,
    handleDiscountItemAction,
  };
}
