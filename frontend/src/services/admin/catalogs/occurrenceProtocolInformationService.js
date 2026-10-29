import { requestJson } from "../../common/apiRequest.js";
import { getSessionConnection } from "../../common/apiConfig";

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

function request(path, options = {}) {
  return requestJson(path, options, "Não foi possível concluir a operação.");
}

export function getOccurrenceProtocolInformation(occurrenceSequence) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/protocol-information?${connectionQuery()}`,
    { cache: "no-store" },
  );
}

export function saveOccurrenceProtocolInformation(occurrenceSequence, information) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/protocol-information?${connectionQuery()}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        technical_description: information.technicalDescription,
        show_technical_description: information.showTechnicalDescription,
        indications: information.indications,
        show_indications: information.showIndications,
        release_criteria: information.releaseCriteria,
        show_release_criteria: information.showReleaseCriteria,
        remuneration_criteria: information.remunerationCriteria,
        show_remuneration_criteria: information.showRemunerationCriteria,
        exchange_remuneration_criteria: information.exchangeRemunerationCriteria,
        show_exchange_remuneration_criteria: information.showExchangeRemunerationCriteria,
        references: information.references,
        show_references: information.showReferences,
      }),
    },
  );
}
