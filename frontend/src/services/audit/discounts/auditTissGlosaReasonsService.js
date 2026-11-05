import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditTissGlosaReasons() {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/tiss-glosa-reasons?${parameters}`,
    {},
    "Não foi possível carregar os motivos TISS de glosa",
  );
}
