import { API_URL } from "./apiConfig";

export async function getAuditBillingItems(
  auditNumber,
  { signal, includeGeneralItems = false, transactionId } = {},
) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const parameters = new URLSearchParams({
    connection,
    include_general_items: String(includeGeneralItems),
  });
  if (transactionId) parameters.set("transaction_id", String(transactionId));

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/billing-items?${parameters}`,
    { credentials: "include", signal },
  );

  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    const error = new Error(responseBody.detail || "Erro ao buscar itens faturados");
    error.status = response.status;
    throw error;
  }

  return response.json();
}
