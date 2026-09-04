import { API_URL } from "./apiConfig";

export async function getAuditMessageCouncilUfs() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/message-council-ufs?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar UFs de conselho");
  return response.json();
}
