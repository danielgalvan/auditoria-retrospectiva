import { createJsonRequester, jsonRequestOptions } from "../../common/apiRequest.js";
import { getSessionConnectionQuery } from "../../common/apiConfig";

const request = createJsonRequester("Não foi possível concluir a operação.");

export function getAuditCriteria() {
  return request(`/audit-criteria?${getSessionConnectionQuery()}`);
}

export function getAvailableAuditCriteria() {
  return request(`/audit-criteria/available?${getSessionConnectionQuery()}`);
}

export function searchAuditCriterionProcedures(term) {
  const query = new URLSearchParams(getSessionConnectionQuery());
  query.set("term", term);
  return request(`/audit-criteria/procedures?${query.toString()}`);
}

export function saveAuditCriterion(criterion) {
  return request(
    `/audit-criteria?${getSessionConnectionQuery()}`,
    jsonRequestOptions("POST", criterion),
  );
}

export function updateAuditCriterion(sequence, criterion) {
  return request(
    `/audit-criteria/${sequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", criterion),
  );
}

export function setAuditCriterionActive(sequence, active) {
  return request(
    `/audit-criteria/${sequence}/status?${getSessionConnectionQuery()}`,
    jsonRequestOptions("PUT", { active }),
  );
}

export function previewCriterionFinalization(sequence) {
  return request(
    `/audits/criteria-finalization/${sequence}/preview?${getSessionConnectionQuery()}`,
  );
}

export function executeCriterionFinalization(sequence, auditNumbers) {
  return request(
    `/audits/criteria-finalization/${sequence}?${getSessionConnectionQuery()}`,
    jsonRequestOptions("POST", { audit_numbers: auditNumbers }),
  );
}
