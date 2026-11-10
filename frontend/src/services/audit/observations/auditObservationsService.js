import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

export async function getAuditObservations(auditNumber, accountNumber) {
  const params = new URLSearchParams(getSessionConnectionQuery());
  if (accountNumber) params.set("nr_seq_conta", String(accountNumber));
  return requestJson(
    `${API_URL}/audits/${auditNumber}/observations?${params}`,
    {},
    "Não foi possível carregar as observações.",
  );
}

async function requestObservation(auditNumber, accountNumber, scope, sequence, options = {}) {
  const params = new URLSearchParams(getSessionConnectionQuery());
  if (accountNumber) params.set("nr_seq_conta", String(accountNumber));
  const suffix = sequence ? `/${sequence}` : "";
  return requestJson(
    `${API_URL}/audits/${auditNumber}/observations/${scope}${suffix}?${params}`,
    options,
    "Não foi possível concluir a operação.",
  );
}

export function createAuditObservation(auditNumber, accountNumber, scope, observation) {
  return requestObservation(auditNumber, accountNumber, scope, null, {
    method: "POST",
    ...jsonRequestOptions("POST", { observation }),
  });
}

export function updateAuditObservation(auditNumber, accountNumber, scope, sequence, observation) {
  return requestObservation(auditNumber, accountNumber, scope, sequence, {
    method: "PUT",
    ...jsonRequestOptions("PUT", { observation }),
  });
}

export function deleteAuditObservation(auditNumber, accountNumber, scope, sequence) {
  return requestObservation(auditNumber, accountNumber, scope, sequence, { method: "DELETE" });
}
