import { jsonRequestOptions, createJsonRequester } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getGroupClassificationCatalog() {
  return request(`/group-classifications/catalog?${getSessionConnectionQuery()}`);
}

export function getConfiguredGroupClassifications() {
  return request(`/group-classifications?${getSessionConnectionQuery()}`);
}

export function enableGroupClassification(sequence) {
  return request(`/group-classifications/${sequence}?${getSessionConnectionQuery()}`, {
    method: "POST",
  });
}

export function setGroupClassificationActive(sequence, active) {
  return request(
    `/group-classifications/${sequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { active }),
  );
}

export function deleteGroupClassification(sequence) {
  return request(`/group-classifications/${sequence}?${getSessionConnectionQuery()}`, {
    method: "DELETE",
  });
}

export function getGroupsForClassification(sequence) {
  return request(`/group-classifications/${sequence}/groups?${getSessionConnectionQuery()}`);
}

export function setGroupRole(sequence, groupSequence, role, active = true) {
  return request(
    `/group-classifications/${sequence}/groups/${groupSequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { role: role || null, active }),
  );
}

export function setGroupRoles(sequence, groupSequences, role) {
  return request(
    `/group-classifications/${sequence}/groups/bulk/role?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { group_sequences: groupSequences, role }),
  );
}

export function resetGroupRoles(sequence, groupSequences) {
  return request(
    `/group-classifications/${sequence}/groups?${getSessionConnectionQuery()}`,
    jsonRequestOptions("DELETE", { group_sequences: groupSequences }),
  );
}

export function deleteGroupRole(sequence, groupSequence) {
  return request(
    `/group-classifications/${sequence}/groups/${groupSequence}?${getSessionConnectionQuery()}`,
    { method: "DELETE" },
  );
}
