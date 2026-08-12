const API_URL = "http://127.0.0.1:5174";

export async function getAudits() {
  const response = await fetch(`${API_URL}/audits/`);

  if (!response.ok) {
    throw new Error("Erro ao buscar auditorias");
  }

  return response.json();
}