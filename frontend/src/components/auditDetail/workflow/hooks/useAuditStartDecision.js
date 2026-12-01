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
    isResponsible,
    message,
    requiresStartConfirmation,
    requiresResponsibleChoice: requiresResponsibleChoiceFromOracle,
    refresh,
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
  const requiresResponsibleChoice = Boolean(
    isResolved && !isReadOnly && profileRole !== "V" && requiresResponsibleChoiceFromOracle,
  );
  const responsibleChoice = responsibleChoiceState.value;
  const responsibleChoicePending = requiresResponsibleChoice && !responsibleChoice;
  const startChoicePending = Boolean(
    requiresStartConfirmation && !startAnalysisDecision && !isReadOnly && profileRole !== "V",
  );
  const nonResponsibleDefaultView =
    !isResponsible && !requiresStartConfirmation && responsibleChoice !== "continue";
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
    } else if (!isResponsible) {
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
        onTechnicalStatusUpdate(getTechnicalStatusAfterStart(editability, result));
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
    requiresStartConfirmation,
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

function getTechnicalStatusAfterStart(editability, result) {
  if (editability.isMedicalGroup) return "Em análise médica";
  if (editability.isTechnicalGroup) return "Em análise da Enfermagem";
  return result.audit?.status || result.status || "Em auditoria";
}
