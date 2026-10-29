import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
}

export function getDiscountReasonCatalog(motiveType) {
  return request(`/discount-reason-catalogs/${motiveType}?${connectionQuery()}`);
}

export function updateDiscountReason(motiveType, sequence, changes) {
  return request(
    `/discount-reason-catalogs/${motiveType}/${sequence}?${connectionQuery()}`,
    jsonRequestOptions("PUT", changes),
  );
}

export function updateDiscountReasonsBulk(motiveType, motiveSequences, changes) {
  return request(
    `/discount-reason-catalogs/${motiveType}/bulk?${connectionQuery()}`,
    jsonRequestOptions("PUT", { motive_sequences: motiveSequences, ...changes }),
  );
}
