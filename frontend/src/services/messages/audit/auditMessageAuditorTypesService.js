import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditMessageAuditorTypes() {
  const response = await fetch(
    `${API_URL}/audits/message-auditor-types?connection=${encodeURIComponent(getSessionConnection())}`,
    { credentials: "include" },
  );
  if (!response.ok) throw new Error("Erro ao buscar tipos de auditor");
  return response.json();
}
