import { requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
}

function catalogPath() {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  return `/tiss-glosa-reasons?${query.toString()}`;
}

export function getTissGlosaReasonCatalog() {
  return request(catalogPath());
}

export function updateTissGlosaReasonsBulk(reasonSequences, enabled) {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  return request(`/tiss-glosa-reasons/bulk?${query.toString()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason_sequences: reasonSequences, enabled }),
  });
}

export function updateTissGlosaReasonsOpinionBulk(reasonSequences, requiresOpinion) {
  const query = new URLSearchParams({ connection: getSessionConnection() });
  return request(`/tiss-glosa-reasons/bulk?${query.toString()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason_sequences: reasonSequences, requires_opinion: requiresOpinion }),
  });
}
