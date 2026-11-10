import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function searchInterchangeProcedures(origin, term) {
  const connection = getSessionConnection();

  const query = new URLSearchParams({ connection, ie_origem_proced: origin, term });
  return requestJson(
    `${API_URL}/audits/interchange-procedures?${query}`,
    {},
    "Erro ao buscar procedimentos",
  );
}
