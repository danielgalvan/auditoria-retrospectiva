import { useState } from "react";

import { saveStartAnalysisDecision } from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";
import {
  acknowledgeAuditReadOnlyDialog,
  AUDIT_NOT_STARTED_MESSAGE,
  getStartAnalysisDecision,
  setStartAnalysisDecision,
  shouldShowAuditReadOnlyDialog,
  shouldShowStartAnalysisDialog,
} from "../../../../utils/auditEditability";

export function useAuditStartDecision(auditNumber, editability, callbacks) {
  const { isReadOnly, isResolved, message, requiresStartConfirmation, refresh } = editability;
  const { onAuditUpdate, onTechnicalStatusUpdate, onTimingRefresh } = callbacks;
  const [, setReadOnlyDialogAcknowledgement] = useState(0);
  const [decisionState, setDecisionState] = useState(() => ({
    auditNumber: String(auditNumber),
    value: getStartAnalysisDecision(auditNumber),
  }));
  const [isSavingStartDecision, setIsSavingStartDecision] = useState(false);
  const [isAssumeDialogOpen, setIsAssumeDialogOpen] = useState(false);
  const [startAnalysisError, setStartAnalysisError] = useState("");
  const startAnalysisDecision =
    decisionState.auditNumber === String(auditNumber)
      ? decisionState.value
      : getStartAnalysisDecision(auditNumber);
  const analysisWasNotStarted = requiresStartConfirmation && startAnalysisDecision === "declined";
  const effectiveReadOnly = isReadOnly || analysisWasNotStarted;
  const effectiveReadOnlyMessage = analysisWasNotStarted ? AUDIT_NOT_STARTED_MESSAGE : message;

  function clearStartAnalysisDecision() {
    setStartAnalysisDecision(auditNumber, "");
    setDecisionState({ auditNumber: String(auditNumber), value: "" });
  }

  async function startAnalysis(value) {
    setIsSavingStartDecision(true);
    setStartAnalysisError("");
    try {
      const result = await saveStartAnalysisDecision(auditNumber, value);
      setIsAssumeDialogOpen(false);
      setStartAnalysisDecision(auditNumber, value);
      setDecisionState({ auditNumber: String(auditNumber), value });
      if (value === "started") {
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

  return {
    acknowledgeReadOnly,
    analysisWasNotStarted,
    clearStartAnalysisDecision,
    effectiveReadOnly,
    effectiveReadOnlyMessage,
    isAssumeDialogOpen,
    isReadOnlyDialogOpen:
      isResolved &&
      effectiveReadOnly &&
      !analysisWasNotStarted &&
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
  };
}
