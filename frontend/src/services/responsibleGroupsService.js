import { API_URL } from "./apiConfig";

export async function getResponsibleGroups() {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/responsible-groups?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar grupos de auditoria");
  return response.json();
}
