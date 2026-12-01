import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";
import { getBillingItemGlosaContext } from "./billingItemPayload";
import { clearCachedAuditBillingItems } from "./auditBillingItemsCache";

export async function getAuditBillingItemBatches() {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const result = await requestJson(
    `${API_URL}/audits/billing-items/batches?${parameters}`,
    {},
    "Não foi possível consultar os lotes em andamento.",
  );
  return result.items || [];
}

export async function getAuditBillingItemBatchLock(auditNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items/batch-lock?${parameters}`,
    {},
    "Não foi possível consultar o bloqueio da análise.",
  );
}

export const BILLING_ITEM_BATCH_CHANGED_EVENT = "billing-item-batch-changed";

export function processAuditBillingItemsBatch(auditNumber, transactionId, batch) {
  return startAuditBillingItemsBatch(auditNumber, transactionId, batch);
}

async function startAuditBillingItemsBatch(auditNumber, transactionId, batch) {
  const connection = getSessionConnection();
  const operationId = createOperationId();
  const parameters = new URLSearchParams({
    connection,
    transaction_id: String(transactionId),
  });
  const body = {
    operation_id: operationId,
    operation: batch.operation,
    purpose: batch.purpose || "selected_items",
    display_details: batch.displayDetails || {},
    motive_id: Number(batch.motiveId),
    tiss_motive_id: batch.tissMotiveId ? Number(batch.tissMotiveId) : null,
    notes: batch.notes || "",
    items: batch.items.map((item, index) => ({
      client_id: String(item.clientId ?? item.id ?? index),
      ...getBillingItemGlosaContext(item),
      billed_quantity: Number(item.billedQuantity) || 0,
      discounted_quantity:
        item.discountedQuantity === undefined || item.discountedQuantity === null
          ? null
          : Number(item.discountedQuantity),
      released_quantity:
        item.releasedQuantity === undefined || item.releasedQuantity === null
          ? null
          : Number(item.releasedQuantity),
      work_item_id: Number(item.workItemId ?? item.id) || null,
    })),
  };
  const responseBody = await requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items/batch?${parameters}`,
    jsonRequestOptions("POST", body),
    "Não foi possível iniciar o lote de itens.",
  );
  const accepted = {
    ...responseBody,
    operationId,
    purpose: batch.purpose || "selected_items",
    displayDetails: batch.displayDetails || {},
  };
  clearCachedAuditBillingItems(auditNumber);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(BILLING_ITEM_BATCH_CHANGED_EVENT, {
        detail: accepted,
      }),
    );
  }
  batch.onProgress?.({ ...accepted, processed: 0, failureCount: 0 });
  return accepted;
}

function createOperationId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === "x" ? random : (random & 3) | 8).toString(16);
  });
}
