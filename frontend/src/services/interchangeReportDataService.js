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

export async function getInterchangeReportDetail(auditNumber, sequence) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report-data/${sequence}?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar procedimento do relatório de intercâmbio");
  return response.json();
}

export async function updateInterchangeReportData(auditNumber, sequence, data) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report-data/${sequence}?connection=${encodeURIComponent(connection)}`,
    {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  if (!response.ok) throw new Error("Erro ao atualizar procedimento do relatório de intercâmbio");
  return response.json();
}

export async function createInterchangeReportData(auditNumber, data) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report-data?connection=${encodeURIComponent(connection)}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  if (!response.ok) throw new Error("Erro ao incluir procedimento do relatório de intercâmbio");
  return response.json();
}
