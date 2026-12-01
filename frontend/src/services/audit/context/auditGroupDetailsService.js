import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditGroupDetails(auditNumber) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${auditNumber}/group-details?${new URLSearchParams({ connection })}`,
    {},
    "Não foi possível carregar os detalhes dos grupos.",
  );
}
