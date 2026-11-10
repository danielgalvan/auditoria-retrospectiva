import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { requestJson } from "../../common/apiRequest.js";

export async function getAuditBillingItems(
  auditNumber,
  { signal, includeGeneralItems = false, transactionId } = {},
) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({
    connection,
    include_general_items: String(includeGeneralItems),
  });
  if (transactionId) parameters.set("transaction_id", String(transactionId));

  return requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items?${parameters}`,
    { signal },
    "Erro ao buscar itens faturados",
  );
}
