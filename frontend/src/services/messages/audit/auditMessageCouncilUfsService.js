import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditMessageCouncilUfs() {
  const response = await fetch(
    `${API_URL}/audits/message-council-ufs?connection=${encodeURIComponent(getSessionConnection())}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar UFs de conselho");
  return response.json();
}
