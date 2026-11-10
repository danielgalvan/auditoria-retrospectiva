import { API_URL, getSessionConnection } from "../../common/apiConfig";
import { jsonRequestOptions, requestJson } from "../../common/apiRequest.js";

async function requestAuditPendingIssues(auditNumber, path = "", options = {}) {
  const connection = getSessionConnection();
  return requestJson(
    `${API_URL}/audits/${auditNumber}/pending-issues${path}?${new URLSearchParams({ connection })}`,
    options,
    "Não foi possível concluir a operação da pendência.",
  );
}

export function getAuditPendingIssues(auditNumber) {
  return requestAuditPendingIssues(auditNumber);
}

export function createAuditPendingIssue(auditNumber, accountNumber, item, fields) {
  const query = new URLSearchParams({
    connection: getSessionConnection(),
    nr_seq_conta: accountNumber,
  });
  return requestJson(
    `${API_URL}/audits/${auditNumber}/pending-issues?${query}`,
    jsonRequestOptions("POST", {
      nr_seq_conta_proc: item.procedureAccountId || null,
      nr_seq_conta_mat: item.materialAccountId || null,
      nr_seq_proc_partic: item.procedureParticipantId || null,
      titulo: fields.title,
      texto: fields.text,
    }),
    "Não foi possível salvar a pendência.",
  );
}

export function updateAuditPendingIssue(auditNumber, issueId, fields) {
  return requestAuditPendingIssues(auditNumber, `/${issueId}`, {
    method: "PUT",
    ...jsonRequestOptions("PUT", { titulo: fields.title, texto: fields.text }),
  });
}

export function setAuditPendingIssueResolved(auditNumber, issueId, resolved) {
  return requestAuditPendingIssues(auditNumber, `/${issueId}/resolution`, {
    method: "PATCH",
    ...jsonRequestOptions("PATCH", { resolvida: resolved }),
  });
}

export function deleteAuditPendingIssue(auditNumber, issueId) {
  return requestAuditPendingIssues(auditNumber, `/${issueId}`, { method: "DELETE" });
}
