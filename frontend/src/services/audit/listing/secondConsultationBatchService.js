import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

function batchPayload({ searchId, scope, decision, expectedPendingGuideCount }) {
  return {
    search_id: searchId,
    scope,
    decision,
    ...(expectedPendingGuideCount == null
      ? {}
      : { expected_pending_guide_count: expectedPendingGuideCount }),
  };
}

export function previewSecondConsultationBatch({ searchId, scope, decision }) {
  const parameters = new URLSearchParams({ connection: getSessionConnection() });
  return requestJson(
    `${API_URL}/audits/second-consultation/batch/preview?${parameters}`,
    jsonRequestOptions("POST", batchPayload({ searchId, scope, decision })),
    "Não foi possível calcular as guias pendentes da Segunda Consulta.",
  );
}

export function startSecondConsultationBatch({
  searchId,
  scope,
  decision,
  expectedPendingGuideCount,
}) {
  const parameters = new URLSearchParams({ connection: getSessionConnection() });
  return requestJson(
    `${API_URL}/audits/second-consultation/batch?${parameters}`,
    jsonRequestOptions(
      "POST",
      batchPayload({ searchId, scope, decision, expectedPendingGuideCount }),
    ),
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
