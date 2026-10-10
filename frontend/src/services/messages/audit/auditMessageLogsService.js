import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditMessageLogs(auditNumber, sequence, direction = "sent") {
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/messages/${direction}/${sequence}/logs?connection=${encodeURIComponent(getSessionConnection())}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Não foi possível carregar os logs do envio.");
  return response.json();
}
