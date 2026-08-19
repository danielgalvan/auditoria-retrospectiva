const API_URL = "http://localhost:5174";

export async function getAccountTabsData(auditNumber) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/tabs-data?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar dados das abas da conta");
  }

  return response.json();
}
