import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
}

export function getProfileCatalogAccess() {
  return request(`/profile-auditors/access?${connectionQuery()}`);
}

export function getProfileCatalog(search = "") {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  if (search.trim()) query.set("search", search.trim());
  return request(`/profile-auditors?${query.toString()}`);
}

export function setProfileRoles(profileCodes, role) {
  return request(
    `/profile-auditors/bulk/role?${connectionQuery()}`,
    jsonRequestOptions("PUT", { profile_codes: profileCodes, role }),
  );
}

export function setProfileRoleActive(profileCode, active, role = null) {
  return request(
    `/profile-auditors/${profileCode}?${connectionQuery()}`,
    jsonRequestOptions("PUT", { active, role }),
  );
}

export function deleteProfileRole(profileCode) {
  return request(`/profile-auditors/${profileCode}?${connectionQuery()}`, {
    method: "DELETE",
  });
}
