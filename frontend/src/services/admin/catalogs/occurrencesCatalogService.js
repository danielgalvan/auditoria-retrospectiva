import { requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
}

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

export function getOccurrenceCatalog() {
  return request(`/occurrence-catalogs?${connectionQuery()}`, { cache: "no-store" });
}

export function updateOccurrenceConfiguration(sequence, configuration) {
  return request(`/occurrence-catalogs/${sequence}?${connectionQuery()}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      occurrence_type: configuration.occurrenceType,
      enabled: configuration.enabled,
    }),
  });
}
