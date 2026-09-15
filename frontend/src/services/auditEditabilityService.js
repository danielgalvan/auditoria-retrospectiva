import { API_URL } from "./apiConfig";

export async function getAuditEditability(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/editability?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível verificar o status da auditoria.");
  return response.json();
}

export async function saveStartAnalysisDecision(auditNumber, decision) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/start-analysis-decision?${new URLSearchParams({ connection, decision })}`,
    { method: "POST", credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível registrar o início da análise.");
  return response.json();
}
