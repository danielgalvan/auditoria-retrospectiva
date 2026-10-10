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
    jsonOptions("PUT", { profile_codes: profileCodes, role }),
  );
}

export function setProfileRoleActive(profileCode, active, role = null) {
  return request(
    `/profile-auditors/${profileCode}?${connectionQuery()}`,
    jsonOptions("PUT", { active, role }),
  );
}

export function deleteProfileRole(profileCode) {
  return request(`/profile-auditors/${profileCode}?${connectionQuery()}`, {
    method: "DELETE",
  });
}
