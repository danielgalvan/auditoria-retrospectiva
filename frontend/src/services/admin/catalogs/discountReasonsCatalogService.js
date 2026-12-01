import { jsonRequestOptions, createJsonRequester } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getDiscountReasonCatalog(motiveType) {
  return request(`/discount-reason-catalogs/${motiveType}?${getSessionConnectionQuery()}`);
}

export function updateDiscountReason(motiveType, sequence, changes) {
  return request(
    `/discount-reason-catalogs/${motiveType}/${sequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", changes),
  );
}

export function updateDiscountReasonsBulk(motiveType, motiveSequences, changes) {
  return request(
    `/discount-reason-catalogs/${motiveType}/bulk?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { motive_sequences: motiveSequences, ...changes }),
  );
}
