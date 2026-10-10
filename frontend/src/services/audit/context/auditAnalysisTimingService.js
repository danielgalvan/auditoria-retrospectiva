import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditAnalysisTiming(auditNumber) {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/analysis-timing?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível carregar os tempos da análise.");
  return response.json();
}
