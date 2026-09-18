import { API_URL, getSessionConnection } from "./apiConfig";

function baseUrl(auditNumber, accountNumber) {
  const connection = encodeURIComponent(getSessionConnection());
  return `${API_URL}/audits/${auditNumber}/internal-messages?nr_seq_conta=${accountNumber}&connection=${connection}`;
}

async function request(url, options) {
  const response = await fetch(url, { credentials: "include", ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação.");
  }
  return response.json();
}

export function getInternalAuditMessages(auditNumber, accountNumber) {
  return request(baseUrl(auditNumber, accountNumber));
}

export function createInternalAuditMessage(auditNumber, accountNumber, message) {
  return request(baseUrl(auditNumber, accountNumber), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
}

export function updateInternalAuditMessage(auditNumber, sequence, message) {
  return request(
    `${API_URL}/audits/${auditNumber}/internal-messages/${sequence}?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    },
  );
}

export function releaseInternalAuditMessage(auditNumber, sequence) {
  return request(
    `${API_URL}/audits/${auditNumber}/internal-messages/${sequence}/release?connection=${encodeURIComponent(getSessionConnection())}`,
    { method: "POST" },
  );
}

export function deleteInternalAuditMessage(auditNumber, sequence) {
  return request(
    `${API_URL}/audits/${auditNumber}/internal-messages/${sequence}?connection=${encodeURIComponent(getSessionConnection())}`,
    { method: "DELETE" },
  );
}
