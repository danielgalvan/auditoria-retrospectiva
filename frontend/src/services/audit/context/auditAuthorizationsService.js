import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditAuthorizations(auditNumber) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/authorizations?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Não foi possível consultar as autorizações");
  return response.json();
}
