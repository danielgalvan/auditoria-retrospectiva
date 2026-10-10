import { API_URL } from "../common/apiConfig";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível autenticar.");
  }

  return response.status === 204 ? null : response.json();
}

export function login(credentials) {
  return request("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });
}

export function renewTasySession() {
  return request("/auth/tasy-session/renewal", {
    method: "POST",
  });
}

export function getAvailableConnections() {
  return request("/auth/connections");
}

export function getSession() {
  return request("/auth/session");
}

export function logout() {
  return request("/auth/logout", { method: "POST" });
}
