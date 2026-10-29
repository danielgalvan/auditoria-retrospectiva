import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { getBillingItemGlosaContext } from "./billingItemPayload";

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
