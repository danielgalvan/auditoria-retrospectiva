import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditProtocols(auditNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/protocols?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Não foi possível consultar os protocolos");
  return response.json();
}

export async function getAuditProtocol(auditNumber, protocolNumber, accountNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  if (protocolNumber) parameters.set("nr_seq_protocolo", protocolNumber);
  if (accountNumber) parameters.set("nr_seq_conta", accountNumber);
  const response = await fetch(`${API_URL}/audits/${auditNumber}/protocol?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Não foi possível consultar o protocolo");
  return response.json();
}
