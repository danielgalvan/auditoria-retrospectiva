import { processAuditBillingItemsBatch } from "../../../../../services/audit/items/billingItemsService";

function isParticipant(item) {
  return Boolean(item.isHonorariaParticipant || item.procedureParticipantId);
}

function getClientId(item, index) {
  return String(
    item.id ??
      item.workItemId ??
      item.procedureParticipantId ??
      item.materialAccountId ??
      item.procedureAccountId ??
      `${item.accountNumber}-${index}`,
  );
}

function toBatchItem(item, index, operation) {
  const participant = isParticipant(item);
  const billedQuantity = participant ? 1 : Number(item.billedQuantity) || 0;
  const pendingQuantity = Math.max(0, billedQuantity - (Number(item.discountedItemQuantity) || 0));

  return {
    ...item,
    clientId: getClientId(item, index),
    billedQuantity,
    discountedQuantity:
      operation === "gloss" ? pendingQuantity : Number(item.discountedQuantity) || 0,
    releasedQuantity: operation === "release" ? pendingQuantity : null,
    workItemId: item.workItemId ?? item.id,
  };
}

async function executeBatch({
  auditNumber,
  transactionId,
  items,
  operation,
  details,
  motiveId,
  onProgress,
  purpose = "selected_items",
}) {
  const preparedItems = items.map((item, index) => toBatchItem(item, index, operation));
  const result = await processAuditBillingItemsBatch(auditNumber, transactionId, {
    operation,
    purpose,
    motiveId: motiveId ?? details?.reason,
    tissMotiveId: details?.tissReasonSequence,
    notes: details?.notes || "",
    displayDetails: {
      reasonDescription: details?.reasonDescription || "",
      tissReasonCode: details?.tissReasonCode || "",
      tissReasonDescription: details?.tissReasonDescription || "",
      notes: details?.notes || "",
    },
    items: preparedItems,
    onProgress,
  });

  return {
    operationId: result.operationId,
    auditNumber: result.auditNumber,
    purpose: result.purpose,
    status: result.status,
    total: result.total,
    transactionId,
  };
}

export function glossBillingItemsSequentially({
  auditNumber,
  transactionId,
  items,
  details,
  onProgress,
  purpose,
}) {
  return executeBatch({
    auditNumber,
    transactionId,
    items,
    operation: "gloss",
    details,
    onProgress,
    purpose,
  });
}

export function releasePendingBillingItemsSequentially({
  auditNumber,
  transactionId,
  items,
  details,
  onProgress,
  purpose,
}) {
  return executeBatch({
    auditNumber,
    transactionId,
    items,
    operation: "release",
    details,
    onProgress,
    purpose,
  });
}

export function releaseBillingItemsSequentially({
  auditNumber,
  transactionId,
  motiveId,
  items,
  onProgress,
  purpose,
}) {
  return executeBatch({
    auditNumber,
    transactionId,
    items,
    operation: "undo_gloss",
    motiveId,
    onProgress,
    purpose,
  });
}

export function undoBillingItemReleases({
  auditNumber,
  transactionId,
  motiveId,
  items,
  tissMotiveId,
  onProgress,
  purpose,
}) {
  return executeBatch({
    auditNumber,
    transactionId,
    items,
    operation: "undo_release",
    motiveId,
    details: { tissReasonSequence: tissMotiveId },
    onProgress,
    purpose,
  });
}
