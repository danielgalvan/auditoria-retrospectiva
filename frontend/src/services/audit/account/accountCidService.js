import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAccountCid(auditNumber, transactionId, accountNumber, { signal } = {}) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({
    connection,
    nr_id_transacao: transactionId,
    nr_seq_conta: accountNumber,
  });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/account-cid?${params}`, {
    credentials: "include",
    signal,
  });
  if (!response.ok) throw new Error("CID principal não encontrado para a conta");
  return response.json();
}

export async function searchCids(term) {
  const connection = getSessionConnection();

  const params = new URLSearchParams({ connection, term });
  const response = await fetch(`${API_URL}/audits/cid-search?${params}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Erro ao buscar CIDs");
  return response.json();
}
