import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function searchInterchangeProcedures(origin, term) {
  const connection = getSessionConnection();

  const query = new URLSearchParams({ connection, ie_origem_proced: origin, term });
  const response = await fetch(`${API_URL}/audits/interchange-procedures?${query}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao buscar procedimentos");
  return response.json();
}
