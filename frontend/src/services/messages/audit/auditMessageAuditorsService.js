import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function searchAuditMessageAuditors(term) {
  const params = new URLSearchParams(getSessionConnectionQuery());
  params.set("term", term);
  return requestJson(
    `${API_URL}/audits/message-auditors?${params}`,
    {},
    "Erro ao buscar auditores",
  );
}
