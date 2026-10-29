import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { getBillingItemGlosaContext } from "./billingItemPayload";

export async function getAuditBillingItemBatches() {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/billing-items/batches?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    throw new Error(responseBody.detail || "Não foi possível consultar os lotes em andamento.");
  }
  const result = await response.json();
  return result.items || [];
}

export async function getAuditBillingItemBatchLock(auditNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items/batch-lock?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    throw new Error(responseBody.detail || "Não foi possível consultar o bloqueio da análise.");
  }
  return response.json();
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
  const postUrl = `${API_URL}/audits/${auditNumber}/billing-items/batch?${parameters}`;
  const response = await fetch(postUrl, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const responseBody = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(responseBody.detail || "Não foi possível iniciar o lote de itens.");
  }
  const accepted = {
    ...responseBody,
    operationId,
    purpose: batch.purpose || "selected_items",
    displayDetails: batch.displayDetails || {},
  };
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
