import { jsonRequestOptions, createJsonRequester } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getProfileCatalogAccess() {
  return request(`/profile-auditors/access?${getSessionConnectionQuery()}`);
}

export function getProfileCatalog(search = "") {
  const query = new URLSearchParams(getSessionConnectionQuery());
  if (search.trim()) query.set("search", search.trim());
  return request(`/profile-auditors?${query.toString()}`);
}

export function setProfileRoles(profileCodes, role) {
  return request(
    `/profile-auditors/bulk/role?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { profile_codes: profileCodes, role }),
  );
}

export function setProfileRoleActive(profileCode, active, role = null) {
  return request(
    `/profile-auditors/${profileCode}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { active, role }),
  );
}

export function deleteProfileRole(profileCode) {
  return request(`/profile-auditors/${profileCode}?${getSessionConnectionQuery()}`, {
    method: "DELETE",
  });
}
