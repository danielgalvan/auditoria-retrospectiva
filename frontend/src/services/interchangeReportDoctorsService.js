import { API_URL } from "./apiConfig";

export async function getInterchangeReportDoctors() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/interchange-report-doctors?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar médicos auditores");
  return response.json();
}
