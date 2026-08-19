const API_URL = "http://localhost:5174";

export async function getInterchangeReport(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    API_URL + "/audits/" + auditNumber + "/interchange-report?connection=" + encodeURIComponent(connection),
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao carregar relatório de intercâmbio");
  return response.json();
}
