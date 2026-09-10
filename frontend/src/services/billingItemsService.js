import { API_URL } from "./apiConfig";

export async function getAuditBillingItems(auditNumber) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    const error = new Error(responseBody.detail || "Erro ao buscar itens faturados");
    error.status = response.status;
    throw error;
  }

  return response.json();
}
