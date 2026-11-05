import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getBillingBatchData(nrSeqAnalise, nrIdTransacao, { signal } = {}) {
  const connection = getSessionConnection();

  return requestJson(
    `${API_URL}/audits/${nrSeqAnalise}/billing-batch-data?connection=${encodeURIComponent(connection)}&nr_id_transacao=${encodeURIComponent(nrIdTransacao)}`,
    { signal },
    "Erro ao buscar dados do lote de faturamento",
  );
}
