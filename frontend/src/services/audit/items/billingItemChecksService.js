import { API_URL, getSessionConnection } from "../../common/apiConfig";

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
