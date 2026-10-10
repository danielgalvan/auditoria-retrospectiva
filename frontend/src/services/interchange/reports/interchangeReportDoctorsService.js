import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getInterchangeReportDoctors() {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/interchange-report-doctors?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar médicos auditores");
  return response.json();
}
