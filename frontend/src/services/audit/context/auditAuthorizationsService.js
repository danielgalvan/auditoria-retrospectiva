import { API_URL, getSessionConnection } from "../../common/apiConfig";

export async function getAuditAuthorizations(auditNumber) {
  const connection = getSessionConnection();

  const parameters = new URLSearchParams({ connection });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/authorizations?${parameters}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error("Não foi possível consultar as autorizações");
  return response.json();
}

export async function getAdvanceAuditGuides(auditNumber, transactionId) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({
    connection,
    nr_id_transacao: String(transactionId),
  });
  const response = await fetch(`${API_URL}/audits/${auditNumber}/advance-guides?${parameters}`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Não foi possível carregar as guias da auditoria antecipada.");
  return response.json();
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
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/advance-guides/items/${action}?${parameters}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || errorMessage);
  }
  return response.json();
}
