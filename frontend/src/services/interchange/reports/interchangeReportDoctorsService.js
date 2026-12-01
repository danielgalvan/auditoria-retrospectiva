import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getInterchangeReportDoctors() {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/interchange-report-doctors?connection=${encodeURIComponent(connection)}`,
    {},
    "Erro ao buscar médicos auditores",
  );
}
