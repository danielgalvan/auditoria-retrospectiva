import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditDiscountReasons(motiveType = "N") {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection, ie_tipo_motivo: motiveType });
  return requestJson(
    `${API_URL}/audits/discount-reasons?${parameters}`,
    {},
    "Não foi possível carregar os motivos de glosa",
  );
}
