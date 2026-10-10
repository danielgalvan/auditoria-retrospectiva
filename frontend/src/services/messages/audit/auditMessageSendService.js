import { API_URL, getSessionConnection } from "../../common/apiConfig";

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

export async function updateAuditMessageSend(auditNumber, sequence, payload) {
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/messages/sent/${sequence}?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) throw new Error("Erro ao atualizar mensagem de envio");
  return response.json();
}

export async function createAuditMessageSend(auditNumber, payload) {
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/messages/sent?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) throw new Error("Erro ao incluir mensagem de envio");
  return response.json();
}

export async function sendAuditMessage(auditNumber, sequence) {
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/messages/sent/${sequence}/send?connection=${encodeURIComponent(getSessionConnection())}`,
    {
      method: "POST",
      credentials: "include",
    },
  );
  if (!response.ok) throw new Error("Erro ao enviar mensagem");
  return response.json();
}
