import { jsonRequestOptions, createJsonRequester } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getUserAuditorCatalog(search = "") {
  const query = new URLSearchParams(getSessionConnectionQuery());
  if (search.trim()) query.set("search", search.trim());
  return request(`/user-auditors?${query.toString()}`);
}

export function setUserAuditorRoles(usernames, role) {
  return request(
    `/user-auditors/bulk/role?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { usernames, role }),
  );
}

export function clearUserAuditorRoles(usernames) {
  return request(
    `/user-auditors/bulk?${getSessionConnectionQuery()}`,
    jsonRequestOptions("DELETE", { usernames }),
  );
}
