import { API_URL, getSessionConnection } from "../../common/apiConfig";

async function requestAuditPendingIssues(auditNumber, path = "", options = {}) {
  const connection = getSessionConnection();
  const response = await fetch(
    `${API_URL}/audits/${auditNumber}/pending-issues${path}?${new URLSearchParams({ connection })}`,
    { credentials: "include", ...options },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível concluir a operação da pendência.");
  }
  if (response.status === 204) return null;
  return response.json();
}

export function getAuditPendingIssues(auditNumber) {
  return requestAuditPendingIssues(auditNumber);
}

export function createAuditPendingIssue(auditNumber, accountNumber, item, fields) {
  const query = new URLSearchParams({
    connection: getSessionConnection(),
    nr_seq_conta: accountNumber,
  });
  return fetch(`${API_URL}/audits/${auditNumber}/pending-issues?${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      nr_seq_conta_proc: item.procedureAccountId || null,
      nr_seq_conta_mat: item.materialAccountId || null,
      nr_seq_proc_partic: item.procedureParticipantId || null,
      titulo: fields.title,
      texto: fields.text,
    }),
  }).then(parsePendingIssueResponse);
}

export function updateAuditPendingIssue(auditNumber, issueId, fields) {
  return requestAuditPendingIssues(auditNumber, `/${issueId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ titulo: fields.title, texto: fields.text }),
  });
}

export function setAuditPendingIssueResolved(auditNumber, issueId, resolved) {
  return requestAuditPendingIssues(auditNumber, `/${issueId}/resolution`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resolvida: resolved }),
  });
}

export function deleteAuditPendingIssue(auditNumber, issueId) {
  return requestAuditPendingIssues(auditNumber, `/${issueId}`, { method: "DELETE" });
}

async function parsePendingIssueResponse(response) {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || "Não foi possível salvar a pendência.");
  }
  return response.json();
}
