const API_URL = "http://localhost:5174";

export async function getAudits() {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar auditorias");
  }

  return response.json();
}
