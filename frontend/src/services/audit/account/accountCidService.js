import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAccountCid(auditNumber, transactionId, accountNumber, { signal } = {}) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({
    connection,
    nr_id_transacao: transactionId,
    nr_seq_conta: accountNumber,
  });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/account-cid?${params}`,
    { signal },
    "CID principal não encontrado para a conta",
  );
}

export async function searchCids(term) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({ connection, term });
  return requestJson(`${API_URL}/audits/cid-search?${params}`, {}, "Erro ao buscar CIDs");
}
