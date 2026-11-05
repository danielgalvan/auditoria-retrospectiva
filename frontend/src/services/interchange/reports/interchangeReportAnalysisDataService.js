import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getInterchangeReportAnalysisData(auditNumber) {
  const connection = getSessionConnection();
  const params = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/interchange-report-analysis-data?${params}`,
    {},
    "Erro ao carregar dados da análise",
  );
}
