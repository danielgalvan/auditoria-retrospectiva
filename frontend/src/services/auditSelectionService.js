import { searchAudits } from "./auditSearchService";

function isRequestedAudit(audit, auditNumber) {
  return String(audit?.nrSeqAnalise) === String(auditNumber);
}

function getStoredAudit(auditNumber) {
  try {
    const audit = JSON.parse(sessionStorage.getItem("selectedAudit") || "null");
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
    sessionStorage.setItem("selectedAudit", JSON.stringify(audit));
  }

  return audit;
}
