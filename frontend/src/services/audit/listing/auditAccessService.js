import { createJsonRequester } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível validar o acesso a Auditar.");

export function getAuditAreaAccess() {
  return request("/audits/access?" + getSessionConnectionQuery());
}
