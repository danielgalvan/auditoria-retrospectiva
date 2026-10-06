import { API_URL } from "./apiConfig";

export async function getApplicationLogs(filters, { offset = 0, limit = 50 } = {}) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada.");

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

  const response = await fetch(`${API_URL}/logs/?${params}`, {
    credentials: "include",
  });
  if (!response.ok) {
    const error = new Error("Erro ao carregar eventos de auditoria.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}
