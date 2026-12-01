import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getInterchangeProcedureOrigins() {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/interchange-procedure-origins?connection=${encodeURIComponent(connection)}`,
    {},
    "Erro ao buscar origens de procedimento",
  );
}
