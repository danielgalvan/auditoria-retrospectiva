import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";
import { getBillingItemGlosaContext } from "./billingItemPayload";

export async function getBillingItemAccessRoutes(auditNumber) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({ connection });
  const result = await requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items/access-routes?${parameters}`,
    {},
    "Não foi possível carregar as vias de acesso.",
  );
  return result.items || [];
}

async function postBillingItemAction(auditNumber, transactionId, action, body) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({
    connection,
    transaction_id: String(transactionId),
  });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items/${action}?${parameters}`,
    jsonRequestOptions("POST", body),
    "Não foi possível atualizar o item.",
  );
}

export function addTissGlosaToBillingItem(auditNumber, transactionId, item, tissMotiveId) {
  return postBillingItemAction(auditNumber, transactionId, "tiss-glosas", {
    ...getBillingItemGlosaContext(item),
    tiss_motive_id: Number(tissMotiveId),
  });
}

export function saveBillingAdvanceAuditDecision(auditNumber, transactionId, item, details) {
  const itemContext = getBillingItemGlosaContext(item);
  return postBillingItemAction(auditNumber, transactionId, "advance-audit-decision", {
    account_number: itemContext.account_number,
    procedure_account_id: itemContext.procedure_account_id,
    material_account_id: itemContext.material_account_id,
    source_analysis_number: Number(details.sourceAnalysisNumber),
    guide_sequence: Number(details.guideSequence),
    guide_item_sequence: Number(details.guideItemSequence),
    item_type: details.itemType,
    authorized_quantity: Number(details.authorizedQuantity).toFixed(4),
    notes: details.notes || "",
    glosa_sequences: (details.glosaSequences || []).map(Number),
  });
}

export function releaseAuditBillingItem(auditNumber, transactionId, item, details) {
  return postBillingItemAction(auditNumber, transactionId, "release", {
    ...getBillingItemGlosaContext(item),
    motive_id: Number(details.reason),
    released_quantity: Number(details.releasedQuantity),
    notes: details.notes || "",
  });
}

export function revertAuditBillingItemParticipantGlosa(auditNumber, transactionId, item, motiveId) {
  return postBillingItemAction(auditNumber, transactionId, "revert-participant-glosa", {
    ...getBillingItemGlosaContext(item),
    work_item_id: Number(item.workItemId ?? item.id),
    motive_id: Number(motiveId),
    notes: "",
  });
}

export async function updateAuditBillingItemAccessRoute(
  auditNumber,
  transactionId,
  item,
  accessRouteCode,
) {
  const connection = getSessionConnection();
  const parameters = new URLSearchParams({
    connection,
    transaction_id: String(transactionId),
  });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/billing-items/access-route?${parameters}`,
    jsonRequestOptions("PUT", {
      account_number: Number(item.accountNumber),
      procedure_account_id: Number(item.procedureAccountId),
      access_route_code: String(accessRouteCode),
    }),
    "Não foi possível alterar a via de acesso.",
  );
}

export function glossAuditBillingItem(auditNumber, transactionId, item, details) {
  return postBillingItemAction(auditNumber, transactionId, "gloss", {
    ...getBillingItemGlosaContext(item),
    motive_id: Number(details.reason),
    discounted_quantity: Number(details.discountedQuantity),
    notes: details.notes || "",
  });
}
