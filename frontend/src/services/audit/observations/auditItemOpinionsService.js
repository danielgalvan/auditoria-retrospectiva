import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";
import { getBillingItemReference } from "../items/billingItemContextQuery.js";

export async function getAuditItemOpinions(auditNumber, itemContext = {}) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });

  const itemReference = getBillingItemReference(itemContext);

  if (!itemReference) {
    throw new Error("Não foi possível identificar o item para consultar os pareceres.");
  }

  parameters.set(itemReference[0], itemReference[1]);
  return requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items/opinions?${parameters}`,
    {},
    "Não foi possível carregar os pareceres do item.",
  );
}

export async function getAuditAccountOpinions(auditNumber, accountNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/accounts/${accountNumber}/opinions?${parameters}`,
    {},
    "Não foi possível carregar os pareceres da conta.",
  );
}

export async function getAuditAccountHistory(auditNumber, accountNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/accounts/${accountNumber}/history?${parameters}`,
    {},
    "Não foi possível carregar o histórico da conta.",
  );
}
