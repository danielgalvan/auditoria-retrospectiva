import { API_URL, getSessionConnection } from "../../common/apiConfig";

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

export function getAuditTablePreference(
  preferenceType = "layout",
  source = "auto",
  context = "audit_list",
) {
  const query = new URLSearchParams({ connection: getSessionConnection(), source, context });
  return request(`/audit-table-preferences/${preferenceType}?${query.toString()}`);
}

export function saveAuditTablePreference(
  preferenceType,
  targetScope,
  preference,
  context = "audit_list",
) {
  const query = new URLSearchParams({ connection: getSessionConnection(), context });
  return request(`/audit-table-preferences/${preferenceType}/${targetScope}?${query.toString()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preference }),
  });
}

export function deleteAuditTablePreference(
  preferenceType,
  targetScope,
  context = "audit_list",
  ignoreMissing = false,
) {
  const query = new URLSearchParams({
    connection: getSessionConnection(),
    context,
    ignore_missing: String(ignoreMissing),
  });
  return request(`/audit-table-preferences/${preferenceType}/${targetScope}?${query.toString()}`, {
    method: "DELETE",
  });
}
