import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function searchAudits(filters) {
  const connection = getSessionConnection();

  const response = await fetch(`${API_URL}/audits/search?${new URLSearchParams({ connection })}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(filters),
  });

  if (!response.ok) {
    const error = new Error("Erro ao executar a consulta de auditorias");
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export async function searchBeneficiaries(name) {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/beneficiary-search?${new URLSearchParams({ connection, name })}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar beneficiários");
  }

  return response.json();
}

export async function searchProviders(name) {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/provider-search?${new URLSearchParams({ connection, name })}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar prestadores");
  }

  return response.json();
}
