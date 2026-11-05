import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function createAuditMessageReceivedResponse(auditNumber, sequence) {
  return requestJson(
    `${API_URL}/audits/${auditNumber}/messages/received/${sequence}/response?${getSessionConnectionQuery()}`,
    { method: "POST" },
    "Não foi possível criar a resposta da mensagem.",
  );
}
