import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getInterchangeReportAnalysisData(auditNumber) {
  const connection = getSessionConnection();
  const params = new URLSearchParams({ connection });
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/interchange-report-analysis-data?${params}`,
    { credentials: "include" },
  );

  if (!response.ok) throw new Error("Erro ao carregar dados da análise");
  return response.json();
}
