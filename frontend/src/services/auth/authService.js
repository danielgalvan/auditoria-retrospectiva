import { createJsonRequester, jsonRequestOptions } from "../common/apiRequest.js";

const request = createJsonRequester("Não foi possível autenticar.");

export function login(credentials) {
  return request("/auth/login", jsonRequestOptions("POST", credentials));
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
