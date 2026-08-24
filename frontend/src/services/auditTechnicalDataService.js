import { API_URL } from "./apiConfig";

export async function getAuditTechnicalData(nrSeqAnalise) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${nrSeqAnalise}/technical-data?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );

  if (response.status === 404) {
    const error = new Error("Dados técnicos da auditoria não encontrados");
    error.code = "AUDIT_NOT_FOUND";
    throw error;
  }

  if (!response.ok) {
    throw new Error("Erro ao buscar dados técnicos da auditoria");
  }

  return response.json();
}
