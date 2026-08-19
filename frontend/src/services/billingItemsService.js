const API_URL = "http://localhost:5174";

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
    throw new Error("Erro ao buscar itens faturados");
  }

  return response.json();
}
