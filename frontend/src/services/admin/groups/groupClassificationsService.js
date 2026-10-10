import { API_URL, getSessionConnection } from "../../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

async function request(path, options) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação.");
  }

  return response.json();
}

function jsonOptions(method, body) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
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
    jsonOptions("PUT", { active }),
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
    jsonOptions("PUT", { role: role || null, active }),
  );
}

export function setGroupRoles(sequence, groupSequences, role) {
  return request(
    `/group-classifications/${sequence}/groups/bulk/role?${connectionQuery()}`,
    jsonOptions("PUT", { group_sequences: groupSequences, role }),
  );
}

export function deleteGroupRole(sequence, groupSequence) {
  return request(
    `/group-classifications/${sequence}/groups/${groupSequence}?${connectionQuery()}`,
    { method: "DELETE" },
  );
}
