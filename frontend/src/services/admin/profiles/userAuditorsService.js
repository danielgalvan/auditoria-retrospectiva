import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
}

function connectionQuery() {
  return new URLSearchParams({ connection: getSessionConnection() }).toString();
}

export function getUserAuditorCatalog(search = "") {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  if (search.trim()) query.set("search", search.trim());
  return request(`/user-auditors?${query.toString()}`);
}

export function setUserAuditorRoles(usernames, role) {
  return request(
    `/user-auditors/bulk/role?${connectionQuery()}`,
    jsonRequestOptions("PUT", { usernames, role }),
  );
}

export function clearUserAuditorRoles(usernames) {
  return request(
    `/user-auditors/bulk?${connectionQuery()}`,
    jsonRequestOptions("DELETE", { usernames }),
  );
}
