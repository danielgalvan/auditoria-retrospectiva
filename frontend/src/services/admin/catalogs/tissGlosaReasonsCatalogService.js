import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

function catalogPath() {
  return `/tiss-glosa-reasons?${getSessionConnectionQuery()}`;
}

export function getTissGlosaReasonCatalog() {
  return request(catalogPath());
}

export function updateTissGlosaReasonsBulk(reasonSequences, enabled) {
  return request(
    `/tiss-glosa-reasons/bulk?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { reason_sequences: reasonSequences, enabled }),
  );
}

export function updateTissGlosaReasonsOpinionBulk(reasonSequences, requiresOpinion) {
  return request(
    `/tiss-glosa-reasons/bulk?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", {
      reason_sequences: reasonSequences,
      requires_opinion: requiresOpinion,
    }),
  );
}
