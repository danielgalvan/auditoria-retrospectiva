const API_URL = "http://127.0.0.1:5174";

export async function getAudits() {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/?connection=${encodeURIComponent(connection)}`
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar auditorias");
  }

  return response.json();
}

export async function getAuditBillingItems(auditNumber) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items?connection=${encodeURIComponent(connection)}`
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar itens faturados");
  }

  return response.json();
}
