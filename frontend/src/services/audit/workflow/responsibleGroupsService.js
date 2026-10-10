import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getResponsibleGroups() {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/responsible-groups?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar grupos de auditoria");
  return response.json();
}
