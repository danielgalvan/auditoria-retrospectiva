import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson, requestOk } from "../../common/apiRequest.js";

export async function getAuditEditability(auditNumber) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${auditNumber}/editability?${new URLSearchParams({ connection })}`,
    {},
    "Não foi possível verificar o status da auditoria.",
  );
}

export async function saveStartAnalysisDecision(auditNumber, decision) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${auditNumber}/start-analysis-decision?${new URLSearchParams({ connection, decision })}`,
    { method: "POST" },
    "Não foi possível registrar o início da análise.",
  );
}

export async function clearStartAnalysisDecision(auditNumber) {
  const connection = getSessionConnection();

  await requestOk(
    `${API_URL}/audits/${auditNumber}/start-analysis-decision?${new URLSearchParams({ connection })}`,
    { method: "DELETE" },
    "Não foi possível preparar o início da análise.",
  );
}

export async function releaseAuditAssumption(auditNumber) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${auditNumber}/assumption?${new URLSearchParams({ connection })}`,
    { method: "DELETE" },
    "Não foi possível desvincular-se da auditoria.",
  );
}

async function requestAuditAction(auditNumber, path, fallbackMessage) {
  const connection = getSessionConnection();
  return requestJson(
    `${API_URL}/audits/${auditNumber}/${path}?${new URLSearchParams({ connection })}`,
    { method: "POST" },
    fallbackMessage,
  );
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
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${auditNumber}/forwarding?${new URLSearchParams({
      connection,
      destination_group: destinationGroup,
    })}`,
    jsonRequestOptions("POST", { observation }),
    "Não foi possível encaminhar a auditoria.",
  );
}

export function returnAuditToNursing(auditNumber) {
  return requestAuditAction(
    auditNumber,
    "return-to-nursing",
    "Não foi possível retornar a análise à Enfermagem.",
  );
}
