import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditMessageAuditorTypes() {
  return requestJson(
    `${API_URL}/audits/message-auditor-types?${getSessionConnectionQuery()}`,
    {},
    "Erro ao buscar tipos de auditor",
  );
}
