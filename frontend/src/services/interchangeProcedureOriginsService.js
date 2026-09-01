import { API_URL } from "./apiConfig";

export async function getInterchangeProcedureOrigins() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/interchange-procedure-origins?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar origens de procedimento");
  return response.json();
}
