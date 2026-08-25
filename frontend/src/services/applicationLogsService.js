import { API_URL } from "./apiConfig";

export async function getApplicationLogs(category = "") {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const params = new URLSearchParams({ connection });
  if (category) params.set("category", category);

  const response = await fetch(`${API_URL}/logs/?${params}`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Erro ao carregar logs da aplicação");
  }

  return response.json();
}

export async function clearApplicationLogs(category = "") {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const params = new URLSearchParams({ connection });
  if (category) params.set("category", category);

  const response = await fetch(`${API_URL}/logs/?${params}`, {
    method: "DELETE",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Erro ao limpar logs da aplicação");
  }

  return response.json();
}
