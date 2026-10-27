import {
  addTissGlosaToBillingItem,
  glossAuditBillingItem,
  releaseAuditBillingItem,
  revertAuditBillingItemParticipantGlosa,
} from "../../../../../services/audit/items/billingItemsService";

function getDecisionQuantity(item) {
  return item.isHonorariaParticipant || item.procedureParticipantId
    ? 1
    : Number(item.billedQuantity) || 0;
}

function getPendingQuantity(item) {
  const totalQuantity = getDecisionQuantity(item);
  const discountedQuantity = Number(item.discountedItemQuantity) || 0;
  return Math.max(0, totalQuantity - discountedQuantity);
}

function isParticipantItem(item) {
  return Boolean(item.isHonorariaParticipant || item.procedureParticipantId);
}

function getProcedureId(item) {
  return String(item.procedureAccountId || "").trim();
}

export async function glossBillingItemsSequentially({
  auditNumber,
  transactionId,
  items,
  details,
}) {
  const succeededItems = [];
  const failures = [];

  // Decide participantes antes do procedimento pai para evitar que a glosa integral
  // do procedimento bloqueie a decisão dos participantes.
  const orderedItems = [...items].sort(
    (left, right) => Number(isParticipantItem(right)) - Number(isParticipantItem(left)),
  );
  const failedParticipantProcedures = new Set();
  for (const item of orderedItems) {
    const procedureId = getProcedureId(item);
    if (!isParticipantItem(item) && procedureId && failedParticipantProcedures.has(procedureId)) {
      failures.push({
        item,
        error: new Error(
          "O procedimento não foi glosado porque a decisão de um participante falhou.",
        ),
      });
      continue;
    }

    try {
      try {
        await addTissGlosaToBillingItem(
          auditNumber,
          transactionId,
          item,
          details.tissReasonSequence,
        );
      } catch (error) {
        // Uma tentativa anterior pode ter gravado o TISS antes de a glosa falhar.
        if (!error.message?.includes("já está ativo para o item")) throw error;
      }

      const discountedQuantity = getPendingQuantity(item);
      if (discountedQuantity <= 0) {
        throw new Error("O item não possui quantidade pendente para glosar.");
      }
      await glossAuditBillingItem(auditNumber, transactionId, item, {
        reason: details.reason,
        discountedQuantity,
        notes: details.notes || "",
      });
      succeededItems.push(item);
    } catch (error) {
      failures.push({ item, error });
      if (isParticipantItem(item) && procedureId) failedParticipantProcedures.add(procedureId);
    }
  }

  return { succeededItems, failures };
}

export async function releasePendingBillingItemsSequentially({
  auditNumber,
  transactionId,
  items,
  details,
}) {
  const succeededItems = [];
  const failures = [];

  for (const item of items) {
    try {
      const releasedQuantity = getPendingQuantity(item);
      if (releasedQuantity <= 0) {
        throw new Error("O item não possui quantidade pendente para liberar.");
      }
      await releaseAuditBillingItem(auditNumber, transactionId, item, {
        reason: details.reason,
        releasedQuantity,
        notes: details.notes || "",
      });
      succeededItems.push(item);
    } catch (error) {
      failures.push({ item, error });
    }
  }

  return { succeededItems, failures };
}

export async function releaseBillingItemsSequentially({
  auditNumber,
  transactionId,
  motiveId,
  items,
}) {
  const succeededItems = [];
  const failures = [];
  let currentTransactionId = transactionId;

  // Na reversão, liberar o procedimento pai primeiro permite reverter os participantes.
  const orderedItems = [...items].sort(
    (left, right) => Number(isParticipantItem(left)) - Number(isParticipantItem(right)),
  );
  const failedProcedures = new Set();
  for (const item of orderedItems) {
    const procedureId = getProcedureId(item);
    if (isParticipantItem(item) && procedureId && failedProcedures.has(procedureId)) {
      failures.push({
        item,
        error: new Error(
          "O participante não foi revertido porque a reversão do procedimento falhou.",
        ),
      });
      continue;
    }

    try {
      const releasedQuantity = getDecisionQuantity(item);
      if (releasedQuantity <= 0) {
        throw new Error("O item não possui quantidade apresentada.");
      }

      if (isParticipantItem(item)) {
        const result = await revertAuditBillingItemParticipantGlosa(
          auditNumber,
          currentTransactionId,
          {
            ...item,
            workItemId: item.workItemId ?? item.id,
          },
          motiveId,
        );
        currentTransactionId = result.transactionId || currentTransactionId;
      } else {
        await releaseAuditBillingItem(auditNumber, currentTransactionId, item, {
          reason: motiveId,
          releasedQuantity,
          notes: "",
        });
      }
      succeededItems.push(item);
    } catch (error) {
      failures.push({ item, error });
      if (!isParticipantItem(item) && procedureId) failedProcedures.add(procedureId);
    }
  }

  return { succeededItems, failures, transactionId: currentTransactionId };
}
