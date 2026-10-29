import { requestJson } from "../common/apiRequest.js";

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível autenticar.");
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
