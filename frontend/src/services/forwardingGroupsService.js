import { API_URL } from "./apiConfig";

/** Carrega os grupos que podem receber uma auditoria encaminhada. */
export async function getForwardingGroups(auditNumber) {
  const connection = sessionStorage.getItem("connection");
  if (!connection) throw new Error("Nenhuma conexão selecionada");

  const response = await fetch(
    `${API_URL}/audits/forwarding-groups?${new URLSearchParams({
      connection,
      audit_number: auditNumber,
    })}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível carregar os grupos de destino.");
  return response.json();
}
