import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

export function startSecondConsultationBatch({ searchId, scope, decision }) {
  const parameters = new URLSearchParams({ connection: getSessionConnection() });
  return requestJson(
    `${API_URL}/audits/second-consultation/batch?${parameters}`,
    jsonRequestOptions("POST", {
      search_id: searchId,
      scope,
      decision,
    }),
    "Não foi possível iniciar o lote da Segunda Consulta.",
  );
}

export function getSecondConsultationBatch(batchId) {
  const parameters = new URLSearchParams({ connection: getSessionConnection() });
  return requestJson(
    `${API_URL}/audits/second-consultation/batch/${encodeURIComponent(batchId)}?${parameters}`,
    {},
    "Não foi possível consultar o progresso do lote da Segunda Consulta.",
  );
}
