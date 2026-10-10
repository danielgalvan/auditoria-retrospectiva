import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function searchAuditMessageAuditors(term) {
  const params = new URLSearchParams({ connection: getSessionConnection(), term });
  const response = await fetch(`${API_URL}/audits/message-auditors?${params}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao buscar auditores");
  return response.json();
}
