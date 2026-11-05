import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditAnalysisTiming(auditNumber) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${auditNumber}/analysis-timing?${new URLSearchParams({ connection })}`,
    {},
    "Não foi possível carregar os tempos da análise.",
  );
}
