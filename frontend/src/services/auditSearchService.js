import { API_URL } from "./apiConfig";

export async function searchAudits(filters) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/search?${new URLSearchParams({ connection })}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(filters),
    },
  );

  if (!response.ok) {
    throw new Error("Erro ao executar a consulta de auditorias");
  }

  return response.json();
}

export async function searchBeneficiaries(name) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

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
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/provider-search?${new URLSearchParams({ connection, name })}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar prestadores");
  }

  return response.json();
}
