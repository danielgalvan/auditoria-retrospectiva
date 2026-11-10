import { requestJson, jsonRequestOptions } from "../../common/apiRequest.js";
import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { appendBillingItemContext } from "../items/billingItemContextQuery.js";

function occurrenceUrl(auditNumber, accountNumber, suffix = "", itemContext = {}) {
  const parameters = new URLSearchParams({
    connection: getSessionConnection(),
    nr_seq_conta: String(accountNumber),
  });
  appendBillingItemContext(parameters, itemContext);
  return `${API_URL}/audits/${auditNumber}/occurrences${suffix}?${parameters}`;
}

export function getAuditOccurrences(auditNumber, accountNumber, itemContext = {}) {
  return requestJson(
    occurrenceUrl(auditNumber, accountNumber, "", itemContext),
    {},
    "Não foi possível carregar as ocorrências",
  );
}

export function getAuditOccurrenceObservation(
  auditNumber,
  accountNumber,
  occurrenceId,
  itemContext = {},
) {
  return requestJson(
    occurrenceUrl(auditNumber, accountNumber, `/${occurrenceId}/observation`, itemContext),
    {},
    "Não foi possível carregar os detalhes da glosa/ocorrência.",
  );
}

export function updateAuditOccurrenceStatus(auditNumber, accountNumber, occurrenceId, active) {
  return requestJson(
    occurrenceUrl(auditNumber, accountNumber, `/${occurrenceId}`),
    jsonRequestOptions("PATCH", { active }),
    "Não foi possível atualizar a ocorrência",
  );
}

function submitOccurrenceDecision(
  auditNumber,
  accountNumber,
  occurrenceId,
  action,
  payload,
  fallback,
) {
  return requestJson(
    occurrenceUrl(auditNumber, accountNumber, `/${occurrenceId}/${action}`),
    jsonRequestOptions("POST", payload),
    fallback,
  );
}

export function glossAuditOccurrence(
  auditNumber,
  accountNumber,
  occurrenceId,
  { reason, opinion, itemContext = {} },
) {
  return submitOccurrenceDecision(
    auditNumber,
    accountNumber,
    occurrenceId,
    "gloss",
    {
      nr_seq_mot_liberacao: Number(reason),
      ds_parecer: opinion,
      nr_seq_conta_proc: itemContext.procedureAccountId || null,
      nr_seq_conta_mat: itemContext.materialAccountId || null,
      nr_seq_proc_partic: itemContext.procedureParticipantId || null,
    },
    "Não foi possível aplicar a glosa da ocorrência",
  );
}

export function releaseAuditOccurrence(
  auditNumber,
  accountNumber,
  occurrenceId,
  { reason, opinion, transactionId, itemContext = {} },
) {
  return submitOccurrenceDecision(
    auditNumber,
    accountNumber,
    occurrenceId,
    "release",
    {
      nr_seq_mot_liberacao: Number(reason),
      ds_parecer: opinion,
      nr_id_transacao: Number(transactionId),
      nr_seq_conta_proc: itemContext.procedureAccountId || null,
      nr_seq_conta_mat: itemContext.materialAccountId || null,
      nr_seq_proc_partic: itemContext.procedureParticipantId || null,
    },
    "Não foi possível liberar o item",
  );
}
