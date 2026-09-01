import { API_URL } from "./apiConfig";

export async function searchInterchangeProcedures(origin, term) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const query = new URLSearchParams({
    connection,
    ie_origem_proced: origin,
    term,
  });
  const response = await fetch(
    `${API_URL}/audits/interchange-procedures?${query}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar procedimentos");
  return response.json();
}
