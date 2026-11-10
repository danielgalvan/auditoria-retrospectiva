import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getOccurrenceCatalog() {
  return request(`/occurrence-catalogs?${getSessionConnectionQuery()}`, { cache: "no-store" });
}

export function updateOccurrenceConfiguration(sequence, configuration) {
  return request(
    `/occurrence-catalogs/${sequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", {
      occurrence_type: configuration.occurrenceType,
      enabled: configuration.enabled,
    }),
  );
}
