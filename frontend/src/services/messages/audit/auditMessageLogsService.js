import { API_URL, getSessionConnectionQuery } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditMessageLogs(auditNumber, sequence, direction = "sent") {
  return requestJson(
    `${API_URL}/audits/${auditNumber}/messages/${direction}/${sequence}/logs?${getSessionConnectionQuery()}`,
    {},
    "Não foi possível carregar os logs do envio.",
  );
}
