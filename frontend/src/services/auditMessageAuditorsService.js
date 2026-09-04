import { API_URL } from "./apiConfig";

export async function searchAuditMessageAuditors(term) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const params = new URLSearchParams({ connection, term });
  const response = await fetch(`${API_URL}/audits/message-auditors?${params}`, { credentials: "include" });
  if (!response.ok) throw new Error("Erro ao buscar auditores");
  return response.json();
}
