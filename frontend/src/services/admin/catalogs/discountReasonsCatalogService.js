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

export function getDiscountReasonCatalog(motiveType) {
  return request(`/discount-reason-catalogs/${motiveType}?${connectionQuery()}`);
}

export function updateDiscountReason(motiveType, sequence, changes) {
  return request(
    `/discount-reason-catalogs/${motiveType}/${sequence}?${connectionQuery()}`,
    jsonOptions("PUT", changes),
  );
}

export function updateDiscountReasonsBulk(motiveType, motiveSequences, changes) {
  return request(
    `/discount-reason-catalogs/${motiveType}/bulk?${connectionQuery()}`,
    jsonOptions("PUT", { motive_sequences: motiveSequences, ...changes }),
  );
}
