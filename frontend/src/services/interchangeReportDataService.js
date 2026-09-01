import { API_URL } from "./apiConfig";

export async function getInterchangeReportData(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report-data?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar dados do relatório de intercâmbio");
  return response.json();
}

export async function deleteInterchangeReportData(auditNumber, sequence) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report-data/${sequence}?connection=${encodeURIComponent(connection)}`,
    { method: "DELETE", credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao excluir procedimento do relatório de intercâmbio");
}
