import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditObservations(auditNumber, accountNumber) {
  const params = new URLSearchParams({ connection: getSessionConnection() });
  if (accountNumber) params.set("nr_seq_conta", String(accountNumber));
  const response = await fetch(`${API_URL}/audits/${auditNumber}/observations?${params}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Não foi possível carregar as observações.");
  return response.json();
}

async function requestObservation(auditNumber, accountNumber, scope, sequence, options = {}) {
  const params = new URLSearchParams({
    connection: getSessionConnection(),
  });
  if (accountNumber) params.set("nr_seq_conta", String(accountNumber));
  const suffix = sequence ? `/${sequence}` : "";
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/observations/${scope}${suffix}?${params}`,
    {
      credentials: "include",
      ...options,
    },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação.");
  }
  return response.json();
}

export function createAuditObservation(auditNumber, accountNumber, scope, observation) {
  return requestObservation(auditNumber, accountNumber, scope, null, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ observation }),
  });
}

export function updateAuditObservation(auditNumber, accountNumber, scope, sequence, observation) {
  return requestObservation(auditNumber, accountNumber, scope, sequence, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ observation }),
  });
}

export function deleteAuditObservation(auditNumber, accountNumber, scope, sequence) {
  return requestObservation(auditNumber, accountNumber, scope, sequence, { method: "DELETE" });
}
