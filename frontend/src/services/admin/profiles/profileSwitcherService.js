import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível carregar os perfis disponíveis.");

export function getAvailableUserProfiles() {
  return request(`/profile-switcher?${getSessionConnectionQuery()}`);
}

export function setCurrentUserProfile(profileCode) {
  return request(
    `/profile-switcher/current?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { profile_code: profileCode }),
  );
}
