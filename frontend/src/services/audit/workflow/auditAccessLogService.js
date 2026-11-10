import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

const clientIds = new Map();

export function getAuditAccessClientId(auditNumber) {
  const key = String(auditNumber);
  const existing = clientIds.get(key);
  if (existing) return existing;
  const value =
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  clientIds.set(key, value);
  return value;
}

async function sendAccessLogRequest(auditNumber, action, options = {}) {
  const connection = getSessionConnection();
  const clientId = getAuditAccessClientId(auditNumber);
  return requestJson(
    `${API_URL}/audits/${auditNumber}/access-log/${action}?${new URLSearchParams({ connection, client_id: clientId, ...(options.accessType ? { access_type: options.accessType } : {}) })}`,
    { method: "POST", ...(options.keepalive ? { keepalive: true } : {}) },
    "Não foi possível registrar o acesso à análise.",
  );
}

export function startAuditAccessLog(auditNumber, accessType) {
  return sendAccessLogRequest(auditNumber, "entry", { accessType });
}

export function heartbeatAuditAccessLog(auditNumber) {
  return sendAccessLogRequest(auditNumber, "heartbeat");
}

export function endAuditAccessLog(auditNumber, { keepalive = false } = {}) {
  return sendAccessLogRequest(auditNumber, "exit", { keepalive });
}
