import {
  glossAuditBillingItem,
  releaseAuditBillingItem,
  revertAuditBillingItemParticipantGlosa,
  saveBillingAdvanceAuditDecision,
} from "../../../../services/audit/items/billingItemsService";

function useAuditAccountSingleItemActions({
  auditNumber,
  billingTransactionId,
  defaultReleaseMotiveId,
  discounts,
  isReadOnly,
  itemChecklist,
  refreshAudit,
  selectedDiscountItem,
  setSelectedDiscountItem,
  unselectBulkItem,
  operationInFlightRef,
  setIsSavingItemGlosa,
  setItemGlosaError,
}) {
  async function handleItemDiscount(details) {
    const item = selectedDiscountItem;
    if (!item || isReadOnly || operationInFlightRef.current || !billingTransactionId) return;
    setItemGlosaError("");
    operationInFlightRef.current = true;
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
      operationInFlightRef.current = false;
      setIsSavingItemGlosa(false);
    }
  }

  async function handleItemDiscountReversal(item) {
    if (isReadOnly || operationInFlightRef.current || !billingTransactionId) return;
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
    operationInFlightRef.current = true;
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
      operationInFlightRef.current = false;
      setIsSavingItemGlosa(false);
    }
  }

  return { handleItemDiscount, handleItemDiscountReversal };
}

export default useAuditAccountSingleItemActions;
