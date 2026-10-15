import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditAccessData(auditNumber) {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/access-data?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível carregar os dados de acesso.");
  }

  return response.json();
}
