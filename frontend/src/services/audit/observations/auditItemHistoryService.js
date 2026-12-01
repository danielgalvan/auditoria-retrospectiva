import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";
import { getBillingItemReference } from "../items/billingItemContextQuery.js";

export async function getAuditItemHistory(auditNumber, itemContext = {}) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const itemReference = getBillingItemReference(itemContext);

  if (!itemReference) {
    throw new Error("Não foi possível identificar o item para consultar o histórico.");
  }

  parameters.set(itemReference[0], itemReference[1]);
  return requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items/history?${parameters}`,
    {},
    "Não foi possível carregar o histórico do item.",
  );
}
