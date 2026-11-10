import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";

function baseUrl(analysisSequence) {
  const connection = getSessionConnectionQuery();
  return `${API_URL}/analyses/${analysisSequence}/internal-messages?${connection}`;
}

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getInternalAuditMessages(analysisSequence) {
  return request(baseUrl(analysisSequence));
}

export function getInternalAuditMessageNotificationCounts(analysisSequence) {
  const connection = getSessionConnectionQuery();
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/pending-count?${connection}`,
  );
}

export function getInternalAuditMessageGroups(analysisSequence) {
  const connection = getSessionConnectionQuery();
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/recipient-groups?${connection}`,
  );
}

export function getInternalAuditMessageUsers(analysisSequence) {
  const connection = getSessionConnectionQuery();
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/recipient-users?${connection}`,
  );
}

export function createInternalAuditMessage(analysisSequence, message) {
  return request(baseUrl(analysisSequence), jsonRequestOptions("POST", { message }));
}

export function updateInternalAuditMessage(analysisSequence, sequence, message) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { message }),
  );
}

export function replaceInternalAuditMessage(analysisSequence, sequence, message) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/replace?${getSessionConnectionQuery()}`,
    jsonRequestOptions("POST", { message }),
  );
}

export function releaseInternalAuditMessage(
  analysisSequence,
  sequence,
  { recipientType = "all", groupId = null, username = null } = {},
) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/release?${getSessionConnectionQuery()}`,
    jsonRequestOptions("POST", {
      recipient_type: recipientType,
      group_id: groupId,
      username,
    }),
  );
}

export function cancelInternalAuditMessage(analysisSequence, sequence) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/cancel?${getSessionConnectionQuery()}`,
    { method: "POST" },
  );
}

export function confirmInternalAuditMessageRead(analysisSequence, sequence) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/read?${getSessionConnectionQuery()}`,
    { method: "POST" },
  );
}

export function getInternalAuditMessageRecipients(analysisSequence, sequence) {
  return request(
    `${API_URL}/analyses/${analysisSequence}/internal-messages/${sequence}/recipients?${getSessionConnectionQuery()}`,
  );
}
