import { API_URL, getSessionConnection } from "./apiConfig";

export async function deleteAuditMessageSend(auditNumber, sequence) {
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/messages/sent/${sequence}?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "DELETE",
      credentials: "include",
    },
  );
  if (!response.ok) throw new Error("Erro ao excluir mensagem de envio");
  return response.json();
}
