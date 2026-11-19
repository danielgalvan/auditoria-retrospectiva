import { applicationState } from "../../../state/applicationState";
import { searchAudits } from "./auditSearchService";

export const AUDIT_TABLE_SEARCH_STATE_KEY = "auditTableSearchState:v3";
export const SECOND_CONSULTATION_AUDIT_SEARCH_STATE_KEY = "secondConsultationAuditSearchState:v1";
export const AUDIT_LIST_REFRESH_STATE_KEY = "refreshAuditSearch";
export const AUDIT_LIST_RETURN_PATH_KEY = "auditListReturnPath";

function isRequestedAudit(audit, auditNumber) {
  return String(audit?.nrSeqAnalise) === String(auditNumber);
}

function getStoredAudit(auditNumber) {
  try {
    const audit = JSON.parse(applicationState.get("selectedAudit") || "null");
    return isRequestedAudit(audit, auditNumber) ? audit : null;
  } catch {
    return null;
  }
}

/**
 * Resolves the audit context used by detail routes. Browser history state is
 * transient, so opening a bookmarked URL must not depend on it.
 */
export async function resolveSelectedAudit(auditNumber, navigationAudit) {
  if (isRequestedAudit(navigationAudit, auditNumber)) {
    return navigationAudit;
  }

  const storedAudit = getStoredAudit(auditNumber);
  if (storedAudit) {
    return storedAudit;
  }

  const result = await searchAudits({ nr_seq_analise: Number(auditNumber) });
  const audit = result.audits?.find((item) => isRequestedAudit(item, auditNumber)) || null;

  if (audit) {
    applicationState.set("selectedAudit", JSON.stringify(audit));
  }

  return audit;
}

export function updateCachedAudit(auditNumber, updates) {
  const update = (audit) =>
    isRequestedAudit(audit, auditNumber) ? { ...audit, ...updates } : audit;

  try {
    const selectedAudit = JSON.parse(applicationState.get("selectedAudit") || "null");
    if (isRequestedAudit(selectedAudit, auditNumber)) {
      applicationState.set("selectedAudit", JSON.stringify(update(selectedAudit)));
    }

    const listState = JSON.parse(applicationState.get(AUDIT_TABLE_SEARCH_STATE_KEY) || "null");
    if (Array.isArray(listState?.audits)) {
      applicationState.set(
        AUDIT_TABLE_SEARCH_STATE_KEY,
        JSON.stringify({
          ...listState,
          audits: listState.audits.map(update),
        }),
      );
    }
  } catch {
    // A atualização de cache não pode impedir a auditoria de ser assumida.
  }
}
