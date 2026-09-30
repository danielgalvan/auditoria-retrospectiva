import { API_URL, getSessionConnection } from "./apiConfig";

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
    throw new Error(body.detail || "Não foi possível concluir a operação de preferência.");
  }

  return response.json();
}

export function getAuditTablePreference(preferenceType = "layout", source = "auto") {
  const query = new URLSearchParams({ connection: getSessionConnection(), source });
  return request(`/audit-table-preferences/${preferenceType}?${query.toString()}`);
}

export function saveAuditTablePreference(preferenceType, targetScope, preference) {
  return request(`/audit-table-preferences/${preferenceType}/${targetScope}?${connectionQuery()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preference }),
  });
}

export function deleteAuditTablePreference(preferenceType, targetScope) {
  return request(`/audit-table-preferences/${preferenceType}/${targetScope}?${connectionQuery()}`, {
    method: "DELETE",
  });
}
