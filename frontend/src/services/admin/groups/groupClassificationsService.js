import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
}

export function getGroupClassificationCatalog() {
  return request(`/group-classifications/catalog?${connectionQuery()}`);
}

export function getConfiguredGroupClassifications() {
  return request(`/group-classifications?${connectionQuery()}`);
}

export function enableGroupClassification(sequence) {
  return request(`/group-classifications/${sequence}?${connectionQuery()}`, { method: "POST" });
}

export function setGroupClassificationActive(sequence, active) {
  return request(
    `/group-classifications/${sequence}?${connectionQuery()}`,
    jsonRequestOptions("PUT", { active }),
  );
}

export function deleteGroupClassification(sequence) {
  return request(`/group-classifications/${sequence}?${connectionQuery()}`, { method: "DELETE" });
}

export function getGroupsForClassification(sequence) {
  return request(`/group-classifications/${sequence}/groups?${connectionQuery()}`);
}

export function setGroupRole(sequence, groupSequence, role, active = true) {
  return request(
    `/group-classifications/${sequence}/groups/${groupSequence}?${connectionQuery()}`,
    jsonRequestOptions("PUT", { role: role || null, active }),
  );
}

export function setGroupRoles(sequence, groupSequences, role) {
  return request(
    `/group-classifications/${sequence}/groups/bulk/role?${connectionQuery()}`,
    jsonRequestOptions("PUT", { group_sequences: groupSequences, role }),
  );
}

export function deleteGroupRole(sequence, groupSequence) {
  return request(
    `/group-classifications/${sequence}/groups/${groupSequence}?${connectionQuery()}`,
    { method: "DELETE" },
  );
}
