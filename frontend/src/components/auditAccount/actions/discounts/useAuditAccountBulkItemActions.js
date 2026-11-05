import { useCallback } from "react";

import {
  glossBillingItemsSequentially,
  releasePendingBillingItemsSequentially,
  releaseBillingItemsSequentially,
} from "./bulk/billingItemBatchActions";
import { getBillingItemsForDecision } from "./billingItemDecisionUtils";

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

    return runBatch(items, () =>
      glossBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        items,
        details,
        onProgress,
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

    return runBatch(items, () =>
      releaseBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        motiveId,
        items,
        onProgress,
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

  function handleTotalDiscount(details, onProgress) {
    if (isReadOnly || operationInFlightRef.current || !billingTransactionId) {
      throw new Error(
        "Não foi possível iniciar a glosa total. Atualize os itens e tente novamente.",
      );
    }
    if (!Number(details.tissReasonSequence)) {
      throw new Error("Selecione um motivo TISS para aplicar a glosa total.");
    }
    const items = getBillingItemsForDecision(billingGeneralItems, discounts.itemDiscounts).filter(
      (item) => (Number(item.billedQuantity) || 0) > (Number(item.discountedItemQuantity) || 0),
    );
    if (items.length === 0) throw new Error("Não há itens pendentes para glosar.");

    return runBatch(items, () =>
      glossBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        items,
        details,
        onProgress,
        purpose: "total_gloss",
      }),
    );
  }

  function handleTotalDiscountReversal(onProgress) {
    if (isReadOnly || operationInFlightRef.current || !billingTransactionId) {
      throw new Error(
        "Não foi possível iniciar a reversão da glosa total. Atualize os itens e tente novamente.",
      );
    }
    const motiveId = Number(defaultReleaseMotiveId);
    if (!motiveId) {
      throw new Error("Configure o motivo padrão de liberação para reverter a glosa total.");
    }
    const items = getBillingItemsForDecision(billingGeneralItems, discounts.itemDiscounts).filter(
      (item) => (Number(item.discountedItemQuantity) || 0) > 0,
    );
    if (items.length === 0) throw new Error("Não há itens glosados para reverter.");

    return runBatch(items, () =>
      releaseBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        motiveId,
        items,
        onProgress,
        purpose: "total_undo_gloss",
      }),
    );
  }

  return {
    handleBulkItemDiscount,
    handleBulkItemReversal,
    handleBulkItemRelease,
    handleTotalDiscount,
    handleTotalDiscountReversal,
  };
}

export default useAuditAccountBulkItemActions;
