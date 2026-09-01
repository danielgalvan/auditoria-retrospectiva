import { API_URL } from "./apiConfig";

export async function getInterchangeAuthorizedProcedures(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-authorized-procedures-data?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar procedimentos autorizados e realizados");
  return response.json();
}
