import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

export async function updateAuditedCid(auditNumber, cid, position = 1) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/audited-cid?${params}`,
    jsonRequestOptions("PATCH", { cid, position }),
    "Erro ao salvar CID da auditoria",
  );
}
