import { API_URL } from "./apiConfig";

const ABSOLUTE_URL_PATTERN = /^https?:\/\//i;

async function requestResponse(path, options, fallbackMessage) {
  const url = ABSOLUTE_URL_PATTERN.test(path) ? path : `${API_URL}${path}`;
  const response = await fetch(url, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || body.message || fallbackMessage);
    error.status = response.status;
    error.url = response.url;
    error.responseBody = body;
    throw error;
  }

  return response;
}

export function requestOk(
  path,
  options = {},
  fallbackMessage = "Não foi possível concluir a operação.",
) {
  return requestResponse(path, options, fallbackMessage);
}

export async function requestJson(
  path,
  options = {},
  fallbackMessage = "Não foi possível concluir a operação.",
) {
  const response = await requestResponse(path, options, fallbackMessage);
  return response.status === 204 ? null : response.json();
}

export async function requestBlob(
  path,
  options = {},
  fallbackMessage = "Não foi possível carregar o arquivo.",
) {
  const response = await requestResponse(path, options, fallbackMessage);
  return response.blob();
}

export function createJsonRequester(fallbackMessage) {
  return (path, options = {}) => requestJson(path, options, fallbackMessage);
}

export function jsonRequestOptions(method, body) {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
