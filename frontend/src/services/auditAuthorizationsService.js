import { API_URL } from "./apiConfig";

export async function getAuditAuthorizations(auditNumber, guideNumber, accountNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const parameters = new URLSearchParams({ connection });
  if (guideNumber) parameters.set("nr_seq_guia", guideNumber);
  if (accountNumber) parameters.set("nr_seq_conta", accountNumber);
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/authorizations?${parameters}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível consultar as autorizações");
  return response.json();
}
