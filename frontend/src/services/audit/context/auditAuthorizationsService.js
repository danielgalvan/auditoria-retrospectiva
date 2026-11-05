import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

export async function getAuditAuthorizations(auditNumber) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/authorizations?${parameters}`,
    {},
    "Não foi possível consultar as autorizações",
  );
}

export async function getAdvanceAuditGuides(auditNumber, transactionId) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({
    connection,
    nr_id_transacao: String(transactionId),
  });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/advance-guides?${parameters}`,
    { cache: "no-store" },
    "Não foi possível carregar as guias da auditoria antecipada.",
  );
}

export async function saveAdvanceAuditItemDecision(auditNumber, transactionId, item, details) {
  return sendAdvanceAuditItemDecision(
    auditNumber,
    transactionId,
    "decision",
    {
      guide_sequence: Number(item.guideSequence),
      item_sequence: Number(item.id),
      item_type: item.sourceType,
      authorized_quantity: Number(details.authorizedQuantity).toFixed(4),
      notes: details.notes || "",
      glosa_sequences: (details.glosaSequences || []).map(Number),
    },
    "Não foi possível registrar a decisão do item da guia.",
  );
}

export async function undoAdvanceAuditItemDecision(auditNumber, transactionId, item) {
  return sendAdvanceAuditItemDecision(
    auditNumber,
    transactionId,
    "undo-decision",
    {
      guide_sequence: Number(item.guideSequence),
      item_sequence: Number(item.id),
      item_type: item.sourceType,
    },
    "Não foi possível desfazer a decisão do item da guia.",
  );
}

async function sendAdvanceAuditItemDecision(
  auditNumber,
  transactionId,
  action,
  payload,
  errorMessage,
) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection, transaction_id: String(transactionId) });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/advance-guides/items/${action}?${parameters}`,
    jsonRequestOptions("POST", payload),
    errorMessage,
  );
}
