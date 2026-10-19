import { useState } from "react";

import { saveStartAnalysisDecision } from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";
import { useAuthenticatedSessionValue } from "../../../../utils/authenticatedSession";
import {
  acknowledgeAuditReadOnlyDialog,
  AUDIT_NOT_STARTED_MESSAGE,
  clearResponsibleAccessDecision,
  getResponsibleAccessDecision,
  getStartAnalysisDecision,
  setResponsibleAccessDecision,
  setStartAnalysisDecision,
  shouldShowAuditReadOnlyDialog,
  shouldShowStartAnalysisDialog,
} from "../../../../utils/auditEditability";

export function useAuditStartDecision(auditNumber, editability, callbacks) {
  const {
    auditGroupSequence,
    isReadOnly,
    isResolved,
    message,
    requiresStartConfirmation,
    refresh,
    responsibleUsername,
    status,
    statusCode,
  } = editability;
  const { onAuditUpdate, onTechnicalStatusUpdate, onTimingRefresh } = callbacks;
  const [, setReadOnlyDialogAcknowledgement] = useState(0);
  const [decisionState, setDecisionState] = useState(() => ({
    auditNumber: String(auditNumber),
    value: getStartAnalysisDecision(auditNumber),
  }));
  const [isSavingStartDecision, setIsSavingStartDecision] = useState(false);
  const [isAssumeDialogOpen, setIsAssumeDialogOpen] = useState(false);
  const currentAuditNumber = String(auditNumber);
  const [responsibleChoiceState, setResponsibleChoiceState] = useState({
    auditNumber: currentAuditNumber,
    value: getResponsibleAccessDecision(auditNumber),
  });
  const [startAnalysisError, setStartAnalysisError] = useState("");
  if (responsibleChoiceState.auditNumber !== currentAuditNumber) {
    setResponsibleChoiceState({
      auditNumber: currentAuditNumber,
      value: getResponsibleAccessDecision(auditNumber),
    });
  }
  const startAnalysisDecision =
    decisionState.auditNumber === currentAuditNumber
      ? decisionState.value
      : getStartAnalysisDecision(auditNumber);
  const analysisWasNotStarted = requiresStartConfirmation && startAnalysisDecision === "declined";
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const username = useAuthenticatedSessionValue("username", "");
  const isCurrentResponsible = Boolean(
    username && responsibleUsername && username.toUpperCase() === responsibleUsername.toUpperCase(),
  );
  const isInAudit = statusCode === "A" || status?.toUpperCase() === "EM AUDITORIA";
  const requiresResponsibleChoice = Boolean(
    isResolved &&
    !isReadOnly &&
    profileRole !== "V" &&
    isInAudit &&
    isCurrentResponsible &&
    !requiresStartConfirmation,
  );
  const responsibleChoice = responsibleChoiceState.value;
  const responsibleChoicePending = requiresResponsibleChoice && !responsibleChoice;
  const startChoicePending = Boolean(
    requiresStartConfirmation && !startAnalysisDecision && !isReadOnly && profileRole !== "V",
  );
  const nonResponsibleDefaultView =
    !isCurrentResponsible && !requiresStartConfirmation && responsibleChoice !== "continue";
  const effectiveReadOnly = Boolean(
    isReadOnly ||
    profileRole === "V" ||
    analysisWasNotStarted ||
    nonResponsibleDefaultView ||
    responsibleChoicePending ||
    startChoicePending ||
    responsibleChoice === "view",
  );
  const effectiveReadOnlyMessage =
    responsibleChoice === "view" || nonResponsibleDefaultView
      ? "Esta análise está em modo de visualização."
      : analysisWasNotStarted
        ? AUDIT_NOT_STARTED_MESSAGE
        : message;

  let accessType = null;
  if (isResolved && !startChoicePending && !responsibleChoicePending && !isAssumeDialogOpen) {
    if (
      profileRole === "V" ||
      isReadOnly ||
      analysisWasNotStarted ||
      responsibleChoice === "view"
    ) {
      accessType = "V";
    } else if (requiresStartConfirmation && startAnalysisDecision === "started") {
      accessType = "A";
    } else if (responsibleChoice === "continue") {
      accessType = "A";
    } else if (!isCurrentResponsible) {
      accessType = "V";
    } else {
      accessType = "A";
    }
  }

  function clearStartAnalysisDecision() {
    setStartAnalysisDecision(auditNumber, "");
    clearResponsibleAccessDecision(auditNumber);
    setDecisionState({ auditNumber: currentAuditNumber, value: "" });
    setResponsibleChoiceState({ auditNumber: currentAuditNumber, value: "" });
  }

  async function startAnalysis(value) {
    setIsSavingStartDecision(true);
    setStartAnalysisError("");
    try {
      const result = await saveStartAnalysisDecision(auditNumber, value);
      setIsAssumeDialogOpen(false);
      setStartAnalysisDecision(auditNumber, value);
      setDecisionState({ auditNumber: currentAuditNumber, value });
      if (value === "started") {
        setResponsibleAccessDecision(auditNumber, "continue");
        setResponsibleChoiceState({ auditNumber: currentAuditNumber, value: "continue" });
        const updates = result.audit || {
          status: result.status || "Em auditoria",
          ...(result.responsibleUsername ? { responsible: result.responsibleUsername } : {}),
        };
        updateCachedAudit(auditNumber, updates);
        onAuditUpdate(updates);
        onTechnicalStatusUpdate(updates.status);
        refresh?.();
        onTimingRefresh?.();
      }
    } catch (error) {
      setStartAnalysisError(error.message || "Não foi possível registrar a decisão da análise.");
    } finally {
      setIsSavingStartDecision(false);
    }
  }

  function acknowledgeReadOnly() {
    acknowledgeAuditReadOnlyDialog(auditNumber);
    setReadOnlyDialogAcknowledgement((value) => value + 1);
  }

  function openAssumeDialog() {
    setStartAnalysisError("");
    setIsAssumeDialogOpen(true);
  }

  function chooseResponsibleAccess(value) {
    if (value !== "continue" && value !== "view") return;
    setResponsibleAccessDecision(auditNumber, value);
    setResponsibleChoiceState({ auditNumber: currentAuditNumber, value });
  }

  return {
    acknowledgeReadOnly,
    accessDecisionPending: startChoicePending || responsibleChoicePending,
    accessGroupSequence: auditGroupSequence ?? null,
    accessType,
    analysisWasNotStarted,
    clearStartAnalysisDecision,
    effectiveReadOnly,
    effectiveReadOnlyMessage,
    isAssumeDialogOpen,
    isResponsibleAccessDialogOpen: responsibleChoicePending,
    isReadOnlyDialogOpen:
      isResolved &&
      effectiveReadOnly &&
      !analysisWasNotStarted &&
      !responsibleChoicePending &&
      !startChoicePending &&
      shouldShowAuditReadOnlyDialog(auditNumber),
    isSavingStartDecision,
    isStartAnalysisDialogOpen:
      isResolved &&
      !isReadOnly &&
      requiresStartConfirmation &&
      !startAnalysisDecision &&
      shouldShowStartAnalysisDialog(auditNumber),
    openAssumeDialog,
    startAnalysis,
    startAnalysisDecision,
    startAnalysisError,
    chooseResponsibleAccess,
  };
}
