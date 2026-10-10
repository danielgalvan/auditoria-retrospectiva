import { API_URL, getSessionConnection } from "../../common/apiConfig";

function baseUrl(analysisSequence) {
  const connection = encodeURIComponent(getSessionConnection());
  return `${API_URL}/analyses/${analysisSequence}/internal-messages?connection=${connection}`;
}

async function request(url, options) {
  const response = await fetch(url, { credentials: "include", ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação.");
  }
  return response.json();
}

export function getInternalAuditMessages(analysisSequence) {
  return request(baseUrl(analysisSequence));
}

export function getInternalAuditMessageNotificationCounts(analysisSequence) {
  const connection = encodeURIComponent(getSessionConnection());
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/pending-count?connection=${connection}`,
  );
}

export function getInternalAuditMessageGroups(analysisSequence) {
  const connection = encodeURIComponent(getSessionConnection());
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/recipient-groups?connection=${connection}`,
  );
}

export function getInternalAuditMessageUsers(analysisSequence) {
  const connection = encodeURIComponent(getSessionConnection());
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/recipient-users?connection=${connection}`,
  );
}

export function createInternalAuditMessage(analysisSequence, message) {
  return request(baseUrl(analysisSequence), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
}

export function updateInternalAuditMessage(analysisSequence, sequence, message) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    },
  );
}

export function replaceInternalAuditMessage(analysisSequence, sequence, message) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/replace?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    },
  );
}

export function releaseInternalAuditMessage(
  analysisSequence,
  sequence,
  { recipientType = "all", groupId = null, username = null } = {},
) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/release?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient_type: recipientType,
        group_id: groupId,
        username,
      }),
    },
  );
}

export function cancelInternalAuditMessage(analysisSequence, sequence) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/cancel?connection=${encodeURIComponent(getSessionConnection())}`,
    { method: "POST" },
  );
}

export function confirmInternalAuditMessageRead(analysisSequence, sequence) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/read?connection=${encodeURIComponent(getSessionConnection())}`,
    { method: "POST" },
  );
}

export function getInternalAuditMessageRecipients(analysisSequence, sequence) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/recipients?connection=${encodeURIComponent(getSessionConnection())}`,
  );
}
