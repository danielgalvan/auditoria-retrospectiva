import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getBillingBatchData(nrSeqAnalise, nrIdTransacao, { signal } = {}) {
  const connection = getSessionConnection();

  const response = await fetch(
    `${API_URL}/audits/${nrSeqAnalise}/billing-batch-data?connection=${encodeURIComponent(connection)}&nr_id_transacao=${encodeURIComponent(nrIdTransacao)}`,
    { credentials: "include", signal },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar dados do lote de faturamento");
  }

  return response.json();
}
