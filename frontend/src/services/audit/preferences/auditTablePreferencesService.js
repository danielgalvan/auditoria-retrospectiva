import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação de preferência.");

export function getAuditTablePreference(
  preferenceType = "layout",
  source = "auto",
  context = "audit_list",
) {
  const query = new URLSearchParams(getSessionConnectionQuery());
  query.set("source", source);
  query.set("context", context);
  return request(`/audit-table-preferences/${preferenceType}?${query.toString()}`);
}

export function saveAuditTablePreference(
  preferenceType,
  targetScope,
  preference,
  context = "audit_list",
) {
  const query = new URLSearchParams(getSessionConnectionQuery());
  query.set("context", context);
  return request(
    `/audit-table-preferences/${preferenceType}/${targetScope}?${query.toString()}`,
    jsonRequestOptions("PUT", { preference }),
  );
}

export function deleteAuditTablePreference(
  preferenceType,
  targetScope,
  context = "audit_list",
  ignoreMissing = false,
) {
  const query = new URLSearchParams(getSessionConnectionQuery());
  query.set("context", context);
  query.set("ignore_missing", String(ignoreMissing));
  return request(`/audit-table-preferences/${preferenceType}/${targetScope}?${query.toString()}`, {
    method: "DELETE",
  });
}
