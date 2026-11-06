import { useCallback } from "react";

import {
  glossBillingItemsSequentially,
  releasePendingBillingItemsSequentially,
  releaseBillingItemsSequentially,
} from "./bulk/billingItemBatchActions";
import { getBillingItemsForDecision } from "./billingItemDecisionUtils";
import { getBillingItemSelectionKey } from "../../selection/billingItemSelectionContext";

function includesEveryItem(selectedItems, expectedItems) {
  if (expectedItems.length === 0) return false;
  const selectedKeys = new Set(
    selectedItems.map((item) => getBillingItemSelectionKey(item, item.accountNumber)),
  );
  return expectedItems.every((item) =>
    selectedKeys.has(getBillingItemSelectionKey(item, item.accountNumber)),
  );
}

function getSelectedItems(selectedItemsToDiscount, selectedItemsToRevert) {
  const selectedByKey = new Map();
  [...selectedItemsToDiscount, ...selectedItemsToRevert].forEach((item) => {
    selectedByKey.set(getBillingItemSelectionKey(item, item.accountNumber), item);
  });
  return [...selectedByKey.values()];
}

function useAuditAccountBulkItemActions({
  auditNumber,
  billingTransactionId,
  billingGeneralItems,
  defaultReleaseMotiveId,
  discounts,
  isReadOnly,
  selectedItemsToDiscount,
  selectedItemsToRevert,
  unselectBulkItems,
  operationInFlightRef,
  setIsSavingItemGlosa,
}) {
  const runBatch = useCallback(
    async (items, execute) => {
      operationInFlightRef.current = true;
      setIsSavingItemGlosa(true);
      try {
        const result = await execute();
        unselectBulkItems(items);
        return result;
      } finally {
        operationInFlightRef.current = false;
        setIsSavingItemGlosa(false);
      }
    },
    [operationInFlightRef, setIsSavingItemGlosa, unselectBulkItems],
  );

  function ensureNoDecisionInProgress() {
    if (operationInFlightRef.current) {
      throw new Error("Já existe uma decisão de item em andamento.");
    }
  }

  function handleBulkItemDiscount(details, onProgress) {
    const items = [...selectedItemsToDiscount];
    if (isReadOnly || items.length === 0) return;
    ensureNoDecisionInProgress();
    if (!billingTransactionId) {
      throw new Error("Atualize os itens da conta antes de aplicar a glosa em lote.");
    }
    if (!Number(details.tissReasonSequence)) {
      throw new Error("Selecione um motivo TISS para aplicar a glosa aos itens.");
    }
    const pendingItems = getBillingItemsForDecision(
      billingGeneralItems,
      discounts.itemDiscounts,
    ).filter(
      (item) => (Number(item.billedQuantity) || 0) > (Number(item.discountedItemQuantity) || 0),
    );
    const purpose = includesEveryItem(items, pendingItems) ? "total_gloss" : "selected_items";
    const itemsToClear =
      purpose === "total_gloss"
        ? getSelectedItems(selectedItemsToDiscount, selectedItemsToRevert)
        : items;

    return runBatch(itemsToClear, () =>
      glossBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        items,
        details,
        onProgress,
        ...(purpose === "total_gloss" ? { purpose } : {}),
      }),
    );
  }

  function handleBulkItemReversal(onProgress) {
    const items = [...selectedItemsToRevert];
    if (isReadOnly || items.length === 0) return;
    ensureNoDecisionInProgress();
    const motiveId = Number(defaultReleaseMotiveId);
    if (!motiveId) {
      throw new Error("Configure o motivo padrão de liberação para reverter as glosas.");
    }
    if (!billingTransactionId) {
      throw new Error("Atualize os itens da conta antes de reverter as glosas em lote.");
    }
    const discountedItems = getBillingItemsForDecision(
      billingGeneralItems,
      discounts.itemDiscounts,
    ).filter((item) => (Number(item.discountedItemQuantity) || 0) > 0);
    const purpose = includesEveryItem(items, discountedItems)
      ? "total_undo_gloss"
      : "selected_items";
    const itemsToClear =
      purpose === "total_undo_gloss"
        ? getSelectedItems(selectedItemsToDiscount, selectedItemsToRevert)
        : items;

    return runBatch(itemsToClear, () =>
      releaseBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        motiveId,
        items,
        onProgress,
        ...(purpose === "total_undo_gloss" ? { purpose } : {}),
      }),
    );
  }

  function handleBulkItemRelease(details, onProgress) {
    const items = [...selectedItemsToDiscount];
    if (isReadOnly || items.length === 0) return;
    ensureNoDecisionInProgress();
    if (!billingTransactionId) {
      throw new Error("Atualize os itens da conta antes de liberar os itens selecionados.");
    }

    return runBatch(items, () =>
      releasePendingBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        items,
        details,
        onProgress,
      }),
    );
  }

  return {
    handleBulkItemDiscount,
    handleBulkItemReversal,
    handleBulkItemRelease,
  };
}

export default useAuditAccountBulkItemActions;
