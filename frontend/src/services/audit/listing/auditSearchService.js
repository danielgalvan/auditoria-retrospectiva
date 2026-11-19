import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

export async function searchAudits(filters) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/search?${new URLSearchParams({ connection })}`,
    jsonRequestOptions("POST", filters),
    "Erro ao executar a consulta de auditorias",
  );
}

export async function searchSecondConsultationAudits(filters) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/second-consultation/search?${new URLSearchParams({ connection })}`,
    jsonRequestOptions("POST", filters),
    "Erro ao executar a consulta de auditorias de segunda consulta",
  );
}

export async function searchBeneficiaries(name) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/beneficiary-search?${new URLSearchParams({ connection, name })}`,
    {},
    "Erro ao buscar beneficiários",
  );
}

export async function searchProviders(name) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/provider-search?${new URLSearchParams({ connection, name })}`,
    {},
    "Erro ao buscar prestadores",
  );
}
