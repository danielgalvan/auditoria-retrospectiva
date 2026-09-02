import { API_URL } from "./apiConfig";

export async function getInterchangeReportAccountData(
  auditNumber,
  accountNumber,
  transactionId,
) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const params = new URLSearchParams({
    connection,
    nr_seq_conta: String(accountNumber),
  });
  if (transactionId) params.set("nr_id_transacao", String(transactionId));
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report-account-data?${params}`,
    { credentials: "include" },
  );

  if (!response.ok) throw new Error("Erro ao carregar dados da conta");
  return response.json();
}
