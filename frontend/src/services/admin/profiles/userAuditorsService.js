import { API_URL, getSessionConnection } from "../../common/apiConfig";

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

function connectionQuery() {
  return new URLSearchParams({ connection: getSessionConnection() }).toString();
}

function jsonOptions(method, body) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function getUserAuditorCatalog(search = "") {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  if (search.trim()) query.set("search", search.trim());
  return request(`/user-auditors?${query.toString()}`);
}

export function setUserAuditorRoles(usernames, role) {
  return request(
    `/user-auditors/bulk/role?${connectionQuery()}`,
    jsonOptions("PUT", { usernames, role }),
  );
}

export function clearUserAuditorRoles(usernames) {
  return request(`/user-auditors/bulk?${connectionQuery()}`, jsonOptions("DELETE", { usernames }));
}
