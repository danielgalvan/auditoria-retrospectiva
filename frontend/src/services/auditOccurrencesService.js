import { API_URL } from "./apiConfig";

export async function getAuditOccurrences(auditNumber, accountNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const parameters = new URLSearchParams({
    connection,
    nr_seq_conta: accountNumber,
  });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/occurrences?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível carregar as ocorrências");
  return response.json();
}
