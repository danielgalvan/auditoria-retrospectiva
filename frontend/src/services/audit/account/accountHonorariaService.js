import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAccountHonoraria(auditNumber, transactionId) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({
    connection,
    nr_id_transacao: transactionId,
  });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/account-honoraria?${params}`,
    {},
    "Erro ao buscar honorários da análise",
  );
}
