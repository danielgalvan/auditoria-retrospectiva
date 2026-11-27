import { createJsonRequester } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível validar o acesso à Segunda Consulta.");

export function getSecondConsultationAccess() {
  return request("/audits/second-consultation/access?" + getSessionConnectionQuery());
}
