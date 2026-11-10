import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditMessageCouncilUfs() {
  return requestJson(
    `${API_URL}/audits/message-council-ufs?${getSessionConnectionQuery()}`,
    {},
    "Erro ao buscar UFs de conselho",
  );
}
