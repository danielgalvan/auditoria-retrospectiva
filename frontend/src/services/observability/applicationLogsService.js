import { API_URL, getSessionConnection } from "../common/apiConfig";
import { requestJson } from "../common/apiRequest.js";

export async function getApplicationLogs(filters, { offset = 0, limit = 50 } = {}) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({
    connection,
    date_from: filters.dateFrom,
    date_to: filters.dateTo,
    offset: String(offset),
    limit: String(limit),
  });
  const queryKeys = {
    username: "username",
    profileCode: "profile_code",
    category: "category",
    action: "action",
    outcome: "outcome",
    resourceType: "resource_type",
    resourceId: "resource_id",
    operationId: "operation_id",
  };
  Object.entries(queryKeys).forEach(([filterKey, queryKey]) => {
    const value = filters[filterKey]?.trim?.() ?? filters[filterKey];
    if (value) params.set(queryKey, value);
  });

  return requestJson(`${API_URL}/logs/?${params}`, {}, "Erro ao carregar eventos de auditoria.");
}
