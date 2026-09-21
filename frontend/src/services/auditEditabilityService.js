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

export async function clearStartAnalysisDecision(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/start-analysis-decision?${new URLSearchParams({ connection })}`,
    { method: "DELETE", credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível preparar o início da análise.");
}

export async function releaseAuditAssumption(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/assumption?${new URLSearchParams({ connection })}`,
    { method: "DELETE", credentials: "include" },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível desvincular-se da auditoria.");
  }
  return response.json();
}

async function requestAuditAction(auditNumber, path, fallbackMessage) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/${path}?${new URLSearchParams({ connection })}`,
    { method: "POST", credentials: "include" },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || fallbackMessage);
  }
  return response.json();
}

export function finalizeAuditAnalysis(auditNumber) {
  return requestAuditAction(
    auditNumber,
    "finalize-analysis",
    "Não foi possível finalizar a análise.",
  );
}

export async function undoFinalizeAuditAnalysis(auditNumber) {
  return requestAuditAction(
    auditNumber,
    "undo-finalize-analysis",
    "Não foi possível desfazer a finalização.",
  );
}

export async function forwardAuditToAnotherGroup(auditNumber, destinationGroup, observation) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/forwarding?${new URLSearchParams({
      connection,
      destination_group: destinationGroup,
    })}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observation }),
    },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível encaminhar a auditoria.");
  }
  return response.json();
}
