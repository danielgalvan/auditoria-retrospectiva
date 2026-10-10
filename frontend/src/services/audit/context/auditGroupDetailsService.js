import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditGroupDetails(auditNumber) {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/group-details?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível carregar os detalhes dos grupos.");
  }

  return response.json();
}
