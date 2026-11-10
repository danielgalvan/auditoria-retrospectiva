import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

async function requestBillingItemChecks(
  auditNumber,
  transactionId,
  { method, body, signal, pathSuffix = "" } = {},
) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection, transaction_id: String(transactionId) });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/billing-item-checks${pathSuffix}?${parameters}`,
    body ? { ...jsonRequestOptions(method, body), signal } : { method, signal },
    "Não foi possível carregar a conferência dos itens.",
  );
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
