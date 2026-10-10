import { API_URL, getSessionConnection } from "../../common/apiConfig";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível carregar os perfis disponíveis.");
  }

  return response.json();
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
