import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

function decisionUrl(auditNumber, guideSequence) {
  const params = new URLSearchParams({
    connection: getSessionConnection(),
    nr_seq_guia: String(guideSequence),
  });
  return `${API_URL}/audits/${auditNumber}/second-consultation/decision?${params}`;
}

export function getSecondConsultationDecision(auditNumber, guideSequence) {
  return requestJson(
    decisionUrl(auditNumber, guideSequence),
    undefined,
    "Erro ao carregar a decisão da ficha de Segunda Consulta",
  );
}

export function saveSecondConsultationDecision(auditNumber, guideSequence, decision, complement) {
  return requestJson(
    decisionUrl(auditNumber, guideSequence),
    jsonRequestOptions("PUT", {
      nr_seq_guia: guideSequence,
      decision,
      complement,
    }),
    "Erro ao salvar a decisão da ficha de Segunda Consulta",
  );
}
