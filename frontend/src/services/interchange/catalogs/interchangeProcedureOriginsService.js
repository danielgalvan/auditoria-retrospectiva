import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getInterchangeProcedureOrigins() {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/interchange-procedure-origins?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar origens de procedimento");
  return response.json();
}
