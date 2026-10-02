import { API_URL } from "./apiConfig";

export async function getAuditGroupDetails(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/group-details?${new URLSearchParams({ connection })}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível carregar os detalhes dos grupos.");
  }

  return response.json();
}
