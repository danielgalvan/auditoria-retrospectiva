import { API_URL } from "./apiConfig";

export async function getBillingBatchData(nrSeqAnalise) {
  const connection = sessionStorage.getItem("connection");

  if (!connection) {
    throw new Error("Nenhuma conexão selecionada");
  }

  const response = await fetch(
    `${API_URL}/audits/${nrSeqAnalise}/billing-batch-data?connection=${encodeURIComponent(connection)}`,
    { credentials: "include" },
  );

  if (!response.ok) {
    throw new Error("Erro ao buscar dados do lote de faturamento");
  }

  return response.json();
}
