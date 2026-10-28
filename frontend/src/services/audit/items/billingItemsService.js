import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditBillingItems(
  auditNumber,
  { signal, includeGeneralItems = false, transactionId } = {},
) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({
    connection,
    include_general_items: String(includeGeneralItems),
  });
  if (transactionId) parameters.set("transaction_id", String(transactionId));

  const response = await fetch(`${API_URL}/audits/${auditNumber}/billing-items?${parameters}`, {
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    const error = new Error(responseBody.detail || "Erro ao buscar itens faturados");
    error.status = response.status;
    throw error;
  }

  return response.json();
}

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

export async function getBillingItemAccessRoutes(auditNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items/access-routes?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    throw new Error(responseBody.detail || "Não foi possível carregar as vias de acesso.");
  }
  const result = await response.json();
  return result.items || [];
}

async function postBillingItemAction(auditNumber, transactionId, action, body) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({
    connection,
    transaction_id: String(transactionId),
  });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items/${action}?${parameters}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    throw new Error(responseBody.detail || "Não foi possível atualizar o item.");
  }
  return response.json();
}

function getBillingItemGlosaContext(item) {
  return {
    account_number: Number(item.accountNumber),
    procedure_account_id: item.procedureAccountId ? Number(item.procedureAccountId) : null,
    material_account_id: item.materialAccountId ? Number(item.materialAccountId) : null,
    procedure_participant_id: item.procedureParticipantId
      ? Number(item.procedureParticipantId)
      : null,
  };
}

export function addTissGlosaToBillingItem(auditNumber, transactionId, item, tissMotiveId) {
  return postBillingItemAction(auditNumber, transactionId, "tiss-glosas", {
    ...getBillingItemGlosaContext(item),
    tiss_motive_id: Number(tissMotiveId),
  });
}

export function releaseAuditBillingItem(auditNumber, transactionId, item, details) {
  return postBillingItemAction(auditNumber, transactionId, "release", {
    ...getBillingItemGlosaContext(item),
    motive_id: Number(details.reason),
    released_quantity: Number(details.releasedQuantity),
    notes: details.notes || "",
  });
}

export function revertAuditBillingItemParticipantGlosa(auditNumber, transactionId, item, motiveId) {
  return postBillingItemAction(auditNumber, transactionId, "revert-participant-glosa", {
    ...getBillingItemGlosaContext(item),
    work_item_id: Number(item.workItemId ?? item.id),
    motive_id: Number(motiveId),
    notes: "",
  });
}

export function processAuditBillingItemsBatch(auditNumber, transactionId, batch) {
  return startAuditBillingItemsBatch(auditNumber, transactionId, batch);
}

export const BILLING_ITEM_BATCH_CHANGED_EVENT = "billing-item-batch-changed";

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

export async function updateAuditBillingItemAccessRoute(
  auditNumber,
  transactionId,
  item,
  accessRouteCode,
) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({
    connection,
    transaction_id: String(transactionId),
  });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items/access-route?${parameters}`,
    {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        account_number: Number(item.accountNumber),
        procedure_account_id: Number(item.procedureAccountId),
        access_route_code: String(accessRouteCode),
      }),
    },
  );
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    throw new Error(responseBody.detail || "Não foi possível alterar a via de acesso.");
  }
  return response.json();
}

export function glossAuditBillingItem(auditNumber, transactionId, item, details) {
  return postBillingItemAction(auditNumber, transactionId, "gloss", {
    ...getBillingItemGlosaContext(item),
    motive_id: Number(details.reason),
    discounted_quantity: Number(details.discountedQuantity),
    notes: details.notes || "",
  });
}

async function requestBillingItemChecks(
  auditNumber,
  transactionId,
  { method, body, signal, pathSuffix = "" } = {},
) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection, transaction_id: String(transactionId) });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-item-checks${pathSuffix}?${parameters}`,
    {
      method,
      credentials: "include",
      signal,
      ...(body
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {}),
    },
  );
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    const error = new Error(
      responseBody.detail || "Não foi possível carregar a conferência dos itens.",
    );
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function getAuditBillingItemChecks(auditNumber, transactionId, { signal } = {}) {
  return requestBillingItemChecks(auditNumber, transactionId, { method: "GET", signal });
}

export function updateAuditBillingItemCheck(auditNumber, transactionId, item, checked) {
  return requestBillingItemChecks(auditNumber, transactionId, {
    method: "PUT",
    body: {
      item_type: item.itemType,
      source_id: Number(item.sourceId),
      checked,
    },
  });
}

export function updateAllAuditBillingItemChecks(auditNumber, transactionId, checked) {
  return requestBillingItemChecks(auditNumber, transactionId, {
    method: "PUT",
    pathSuffix: "/all",
    body: { checked },
  });
}
