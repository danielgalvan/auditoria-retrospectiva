import { API_URL } from "./apiConfig";

const ABSOLUTE_URL_PATTERN = /^https?:\/\//i;

export async function requestJson(
  path,
  options = {},
  fallbackMessage = "Não foi possível concluir a operação.",
) {
  const url = ABSOLUTE_URL_PATTERN.test(path) ? path : `${API_URL}${path}`;
  const response = await fetch(url, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || fallbackMessage);
    error.status = response.status;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}

export function jsonRequestOptions(method, body) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
