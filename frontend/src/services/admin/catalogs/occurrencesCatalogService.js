import { API_URL, getSessionConnection } from "../../common/apiConfig";

async function request(path, options) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação.");
  }

  return response.json();
}

function connectionQuery() {
  return `connection=${encodeURIComponent(getSessionConnection())}`;
}

export function getOccurrenceCatalog() {
  return request(`/occurrence-catalogs?${connectionQuery()}`, { cache: "no-store" });
}

export function getOccurrenceRules(sequence) {
  return request(`/occurrence-catalogs/${sequence}/rules?${connectionQuery()}`, {
    cache: "no-store",
  });
}

export function getOccurrenceRuleFilters(occurrenceSequence, ruleSequence) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/rules/${ruleSequence}/filters?${connectionQuery()}`,
    { cache: "no-store" },
  );
}

export function getOccurrenceFilterItems(occurrenceSequence, ruleSequence, filterSequence) {
  return request(
    `/occurrence-catalogs/${occurrenceSequence}/rules/${ruleSequence}/filters/${filterSequence}/items?${connectionQuery()}`,
    { cache: "no-store" },
  );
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
