import { API_URL } from "./apiConfig";

export async function getAuditBillingItems(auditNumber, nrIdTransacao) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items?connection=${encodeURIComponent(connection)}&nr_id_transacao=${encodeURIComponent(nrIdTransacao)}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar itens faturados");
  }

  return response.json();
}
