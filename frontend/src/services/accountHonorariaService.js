import { API_URL } from "./apiConfig";

export async function getAccountHonoraria(auditNumber, accountNumber, transactionId) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const params = new URLSearchParams({
    connection,
    nr_seq_conta: accountNumber,
    nr_id_transacao: transactionId,
  });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/account-honoraria?${params}`,
    { credentials: "include" },
  );
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({}));
    throw new Error(responseBody.detail || "Erro ao buscar honorários da conta");
  }
  return response.json();
}
