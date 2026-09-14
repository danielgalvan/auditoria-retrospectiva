const FINALIZED_STATUSES = new Set([
  "atendimento encerrado",
  "auditoria técnica finalizada",
]);

export function isAuditReadOnly(status) {
  return FINALIZED_STATUSES.has(String(status || "").trim().toLocaleLowerCase("pt-BR"));
}

export const READ_ONLY_AUDIT_MESSAGE = "Essa auditoria foi finalizada e não pode ser editada.";

const AUDIT_ENTRY_KEY = "auditReadOnlyDialogEntry";
const AUDIT_DIALOG_ACKNOWLEDGED_KEY = "auditReadOnlyDialogAcknowledged";

export function startAuditEntry(auditNumber) {
  sessionStorage.setItem(AUDIT_ENTRY_KEY, String(auditNumber));
  sessionStorage.removeItem(AUDIT_DIALOG_ACKNOWLEDGED_KEY);
}

export function shouldShowAuditReadOnlyDialog(auditNumber) {
  const value = String(auditNumber);
  return sessionStorage.getItem(AUDIT_ENTRY_KEY) === value
    && sessionStorage.getItem(AUDIT_DIALOG_ACKNOWLEDGED_KEY) !== value;
}

export function acknowledgeAuditReadOnlyDialog(auditNumber) {
  sessionStorage.setItem(AUDIT_DIALOG_ACKNOWLEDGED_KEY, String(auditNumber));
}

export function getStoredAudit(auditNumber) {
  try {
    const audit = JSON.parse(sessionStorage.getItem("selectedAudit") || "null");
    return String(audit?.nrSeqAnalise) === String(auditNumber) ? audit : null;
  } catch {
    return null;
  }
}
