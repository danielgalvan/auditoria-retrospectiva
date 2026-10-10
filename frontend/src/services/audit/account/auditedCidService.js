import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function updateAuditedCid(auditNumber, cid, position = 1) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/audited-cid?${params}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cid, position }),
  });

  if (!response.ok) {
    throw new Error("Erro ao salvar CID da auditoria");
  }

  return response.json();
}
