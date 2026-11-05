import { useCallback, useEffect, useRef, useState } from "react";

import {
  glossBillingItemsSequentially,
  releasePendingBillingItemsSequentially,
  releaseBillingItemsSequentially,
} from "./bulk/billingItemBatchActions";
import {
  glossAuditBillingItem,
  releaseAuditBillingItem,
  revertAuditBillingItemParticipantGlosa,
  saveBillingAdvanceAuditDecision,
} from "../../../../services/audit/items/billingItemsService";
import { applyItemDiscounts } from "../../../../utils/itemDiscounts";

function getBillingItemsForDecision(items, itemDiscounts) {
  return applyItemDiscounts(items, itemDiscounts)
    .filter(
      (item) =>
        item.id &&
        (item.procedureAccountId || item.materialAccountId || item.procedureParticipantId),
    )
    .map((item) => {
      const isHonorariaParticipant =
        Boolean(item.isHonorariaParticipant) || Boolean(item.procedureParticipantId);
      return {
        ...item,
        isHonorariaParticipant,
        workItemId: item.workItemId ?? item.id,
        billedQuantity: isHonorariaParticipant ? 1 : Number(item.billedQuantity) || 0,
      };
    });
}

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
  const itemGlosaOperationInFlight = useRef(false);
  const handledBatchResults = useRef(new Set());
  const [isSavingItemGlosa, setIsSavingItemGlosa] = useState(false);
  const [itemGlosaError, setItemGlosaError] = useState("");

  useEffect(() => {
    const completedJobs = billingBatchJobs.filter(
      (job) =>
        Number(job.auditNumber) === Number(auditNumber) &&
        ["completed", "failed"].includes(job.status) &&
        !handledBatchResults.current.has(job.operationId),
    );
    completedJobs.forEach((job) => {
      handledBatchResults.current.add(job.operationId);
      if (job.status === "completed" && job.failureCount === 0) {
        if (job.purpose === "total_gloss") {
          discounts.applyTotalDiscount(job.displayDetails || {});
        }
        if (job.purpose === "total_undo_gloss") {
          discounts.revertTotalDiscount();
        }
      }
      refreshAudit();
    });
  }, [auditNumber, billingBatchJobs, discounts, refreshAudit]);

  const runBatch = useCallback(
    async (items, execute) => {
      itemGlosaOperationInFlight.current = true;
      setIsSavingItemGlosa(true);
      try {
        const result = await execute();
        unselectBulkItems(items);
        return result;
      } finally {
        itemGlosaOperationInFlight.current = false;
        setIsSavingItemGlosa(false);
      }
    },
    [unselectBulkItems],
  );

  const handleBulkItemDiscount = (details, onProgress) => {
    const items = [...selectedItemsToDiscount];
    if (isReadOnly || items.length === 0) return;
    if (itemGlosaOperationInFlight.current) {
      throw new Error("Já existe uma decisão de item em andamento.");
    }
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
  };

  const handleBulkItemReversal = (onProgress) => {
    const items = [...selectedItemsToRevert];
    if (isReadOnly || items.length === 0) return;
    if (itemGlosaOperationInFlight.current) {
      throw new Error("Já existe uma decisão de item em andamento.");
    }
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
  };

  const handleBulkItemRelease = (details, onProgress) => {
    const items = [...selectedItemsToDiscount];
    if (isReadOnly || items.length === 0) return;
    if (itemGlosaOperationInFlight.current) {
      throw new Error("Já existe uma decisão de item em andamento.");
    }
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
  };

  const handleTotalDiscount = (details, onProgress) => {
    if (isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) {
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
  };

  const handleTotalDiscountReversal = (onProgress) => {
    if (isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) {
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
  };

  const handleItemDiscount = async (details) => {
    const item = selectedDiscountItem;
    if (!item || isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) return;
    setItemGlosaError("");
    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      if (details.advanceAuditDecision) {
        await saveBillingAdvanceAuditDecision(
          auditNumber,
          billingTransactionId,
          item,
          details.advanceAuditDecision,
        );
      } else {
        const saveDecision =
          details.motiveType === "N" ? glossAuditBillingItem : releaseAuditBillingItem;
        await saveDecision(auditNumber, billingTransactionId, item, details);
      }
      if (item.isHonorariaParticipant) {
        setSelectedDiscountItem(null);
      } else {
        discounts.handleItemDiscount(details);
      }
      unselectBulkItem(item);
      void itemChecklist.toggleItem(item, true);
      refreshAudit();
    } catch (error) {
      setItemGlosaError(error.message || "Não foi possível salvar a decisão do item.");
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };

  const handleItemDiscountReversal = async (item) => {
    if (isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) return;
    const motiveId = Number(defaultReleaseMotiveId);
    const releasedQuantity = Number(item.billedQuantity) || 0;
    if (!motiveId) {
      setItemGlosaError(
        "Configure o motivo padrão de liberação para desfazer a glosa sem abrir a janela.",
      );
      return;
    }
    if (releasedQuantity <= 0) return;

    setItemGlosaError("");
    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      if (item.isHonorariaParticipant) {
        await revertAuditBillingItemParticipantGlosa(
          auditNumber,
          billingTransactionId,
          item,
          motiveId,
        );
      } else {
        await releaseAuditBillingItem(auditNumber, billingTransactionId, item, {
          reason: motiveId,
          releasedQuantity,
          notes: "",
        });
      }
      unselectBulkItem(item);
      void itemChecklist.toggleItem(item, true);
      refreshAudit();
    } catch (error) {
      setItemGlosaError(error.message || "Não foi possível desfazer a glosa do item.");
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };

  const handleDiscountItemAction = (item) => {
    if (itemGlosaOperationInFlight.current) return;
    setItemGlosaError("");
    if (item.revertDiscount) {
      void handleItemDiscountReversal(item);
      return;
    }
    discounts.handleItemAction(item);
  };

  return {
    isSavingItemGlosa,
    itemGlosaError,
    setItemGlosaError,
    handleBulkItemDiscount,
    handleBulkItemReversal,
    handleBulkItemRelease,
    handleTotalDiscount,
    handleTotalDiscountReversal,
    handleItemDiscount,
    handleDiscountItemAction,
  };
}
