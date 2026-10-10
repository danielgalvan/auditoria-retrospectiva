import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function createAuditMessageReceivedResponse(auditNumber, sequence) {
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/messages/received/${sequence}/response?connection=${encodeURIComponent(getSessionConnection())}`,
    { method: "POST", credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível criar a resposta da mensagem.");
  return response.json();
}
