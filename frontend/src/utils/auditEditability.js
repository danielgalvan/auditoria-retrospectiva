import { applicationState } from "../state/applicationState";
import { PRE_TECHNICAL_AUDIT_STATUS_CODE } from "../constants/auditStatuses";

const FINALIZED_STATUSES = new Set([
  "atendimento encerrado",
  "liberado para fechamento",
  "auditoria técnica finalizada",
  "em etapa anterior à auditoria técnica",
]);

export function isAuditReadOnly(status) {
  return FINALIZED_STATUSES.has(
    String(status || "")
      .trim()
      .toLocaleLowerCase("pt-BR"),
  );
}

export const READ_ONLY_AUDIT_MESSAGE =
  "O atendimento foi encerrado e esta auditoria não pode ser editada.";
export const AUDIT_NOT_STARTED_MESSAGE =
  "A análise não foi iniciada e está disponível somente para consulta.";
const AUDIT_READ_ONLY_MESSAGE_KEY = "auditReadOnlyMessage";

export function getReadOnlyAuditMessage(status, statusCode, message) {
  if (message) return message;
  if (
    String(applicationState.get("profileRole") || "")
      .trim()
      .toUpperCase() === "V"
  ) {
    return "Seu papel Visualização permite apenas consultar auditorias.";
  }
  if (!status && !statusCode) {
    const storedMessage = getStoredReadOnlyMessage();
    if (storedMessage) return storedMessage;
    status = getStoredAuditFromSession()?.status;
  }
  if (
    statusCode === PRE_TECHNICAL_AUDIT_STATUS_CODE ||
    String(status || "")
      .trim()
      .toLocaleLowerCase("pt-BR") === "em etapa anterior à auditoria técnica"
  ) {
    return "Esta auditoria ainda será revisada pela auditoria técnica e não pode ser editada.";
  }
  if (
    statusCode === "L" ||
    String(status || "")
      .trim()
      .toLocaleLowerCase("pt-BR") === "liberado para fechamento"
  ) {
    return "Esta auditoria foi liberada para fechamento e não pode ser editada.";
  }
  return statusCode === "AUDITORIA_TECNICA_FINALIZADA" ||
    String(status || "")
      .trim()
      .toLocaleLowerCase("pt-BR") === "auditoria técnica finalizada"
    ? "A auditoria técnica foi finalizada e não pode ser editada."
    : READ_ONLY_AUDIT_MESSAGE;
}

export function storeReadOnlyAuditMessage(auditNumber, message) {
  if (!message) {
    applicationState.delete(AUDIT_READ_ONLY_MESSAGE_KEY);
    return;
  }
  applicationState.set(
    AUDIT_READ_ONLY_MESSAGE_KEY,
    JSON.stringify({ auditNumber: String(auditNumber), message }),
  );
}

function getStoredReadOnlyMessage() {
  try {
    const stored = JSON.parse(applicationState.get(AUDIT_READ_ONLY_MESSAGE_KEY) || "null");
    const selectedAudit = getStoredAuditFromSession();
    return stored?.auditNumber === String(selectedAudit?.nrSeqAnalise) ? stored.message : "";
  } catch {
    return "";
  }
}

function getStoredAuditFromSession() {
  try {
    return JSON.parse(applicationState.get("selectedAudit") || "null");
  } catch {
    return null;
  }
}

const AUDIT_ENTRY_KEY = "auditReadOnlyDialogEntry";
const AUDIT_DIALOG_ACKNOWLEDGED_KEY = "auditReadOnlyDialogAcknowledged";
const AUDIT_START_ANALYSIS_DECISION_KEY = "auditStartAnalysisDecision";
const AUDIT_RESPONSIBLE_ACCESS_DECISION_KEY = "auditResponsibleAccessDecision";

export function startAuditEntry(auditNumber) {
  applicationState.set(AUDIT_ENTRY_KEY, String(auditNumber));
  applicationState.delete(AUDIT_DIALOG_ACKNOWLEDGED_KEY);
  applicationState.delete(AUDIT_START_ANALYSIS_DECISION_KEY);
  applicationState.delete(AUDIT_RESPONSIBLE_ACCESS_DECISION_KEY);
}

export function getResponsibleAccessDecision(auditNumber) {
  try {
    const decision = JSON.parse(
      applicationState.get(AUDIT_RESPONSIBLE_ACCESS_DECISION_KEY) || "null",
    );
    return decision?.auditNumber === String(auditNumber) ? decision.value : "";
  } catch {
    return "";
  }
}

export function setResponsibleAccessDecision(auditNumber, value) {
  if (value !== "continue" && value !== "view") return;
  applicationState.set(
    AUDIT_RESPONSIBLE_ACCESS_DECISION_KEY,
    JSON.stringify({ auditNumber: String(auditNumber), value }),
  );
}

export function clearResponsibleAccessDecision(auditNumber) {
  if (getResponsibleAccessDecision(auditNumber)) {
    applicationState.delete(AUDIT_RESPONSIBLE_ACCESS_DECISION_KEY);
  }
}

export function shouldShowAuditReadOnlyDialog(auditNumber) {
  const value = String(auditNumber);
  return (
    applicationState.get(AUDIT_ENTRY_KEY) === value &&
    applicationState.get(AUDIT_DIALOG_ACKNOWLEDGED_KEY) !== value
  );
}

export function acknowledgeAuditReadOnlyDialog(auditNumber) {
  applicationState.set(AUDIT_DIALOG_ACKNOWLEDGED_KEY, String(auditNumber));
}

export function shouldShowStartAnalysisDialog(auditNumber) {
  return (
    applicationState.get(AUDIT_ENTRY_KEY) === String(auditNumber) &&
    !getStartAnalysisDecision(auditNumber)
  );
}

export function getStartAnalysisDecision(auditNumber) {
  try {
    const decision = JSON.parse(applicationState.get(AUDIT_START_ANALYSIS_DECISION_KEY) || "null");
    return decision?.auditNumber === String(auditNumber) ? decision.value : "";
  } catch {
    return "";
  }
}

export function setStartAnalysisDecision(auditNumber, value) {
  applicationState.set(
    AUDIT_START_ANALYSIS_DECISION_KEY,
    JSON.stringify({ auditNumber: String(auditNumber), value }),
  );
  storeReadOnlyAuditMessage(auditNumber, value === "declined" ? AUDIT_NOT_STARTED_MESSAGE : "");
}

export function getStoredAudit(auditNumber) {
  const audit = getStoredAuditFromSession();
  return String(audit?.nrSeqAnalise) === String(auditNumber) ? audit : null;
}
