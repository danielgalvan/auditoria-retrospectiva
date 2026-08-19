const API_URL = "http://localhost:5174";

export async function updateAuditedCid(auditNumber, cid) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/audited-cid?connection=${encodeURIComponent(connection)}`,
    {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cid }),
    }
  );

  if (!response.ok) {
    throw new Error("Erro ao salvar CID da auditoria");
  }

  return response.json();
}
