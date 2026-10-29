import { requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível carregar os perfis disponíveis.");
}

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

export function getAvailableUserProfiles() {
  return request(`/profile-switcher?${connectionQuery()}`);
}

export function setCurrentUserProfile(profileCode) {
  return request(`/profile-switcher/current?${connectionQuery()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profile_code: profileCode }),
  });
}
