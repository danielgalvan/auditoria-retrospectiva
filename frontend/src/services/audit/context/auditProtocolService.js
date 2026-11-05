import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditProtocols(auditNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/protocols?${parameters}`,
    {},
    "Não foi possível consultar os protocolos",
  );
}

export async function getAuditProtocol(auditNumber, protocolNumber, accountNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  if (protocolNumber) parameters.set("nr_seq_protocolo", protocolNumber);
  if (accountNumber) parameters.set("nr_seq_conta", accountNumber);
  return requestJson(
    `${API_URL}/audits/${auditNumber}/protocol?${parameters}`,
    {},
    "Não foi possível consultar o protocolo",
  );
}
