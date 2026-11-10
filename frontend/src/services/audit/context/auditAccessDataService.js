import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditAccessData(auditNumber) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${auditNumber}/access-data?${new URLSearchParams({ connection })}`,
    {},
    "Não foi possível carregar os dados de acesso.",
  );
}
