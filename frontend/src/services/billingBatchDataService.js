import { API_URL } from "./apiConfig";

export async function getBillingBatchData(nrSeqAnalise, nrIdTransacao, { signal } = {}) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${nrSeqAnalise}/billing-batch-data?connection=${encodeURIComponent(connection)}&nr_id_transacao=${encodeURIComponent(nrIdTransacao)}`,
    { credentials: "include", signal },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar dados do lote de faturamento");
  }

  return response.json();
}
