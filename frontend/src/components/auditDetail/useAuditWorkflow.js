import { useState } from "react";

import {
  finalizeAuditAnalysis,
  forwardAuditToAnotherGroup,
  releaseAuditAssumption,
  saveStartAnalysisDecision,
  undoFinalizeAuditAnalysis,
} from "../../services/auditEditabilityService";
import { updateCachedAudit } from "../../services/auditSelectionService";
import {
  acknowledgeAuditReadOnlyDialog,
  AUDIT_NOT_STARTED_MESSAGE,
  getStartAnalysisDecision,
  setStartAnalysisDecision,
  shouldShowAuditReadOnlyDialog,
  shouldShowStartAnalysisDialog,
} from "../../utils/auditEditability";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";

/** Coordena permissões e comandos que alteram o ciclo de vida da auditoria. */
export function useAuditWorkflow(
  auditNumber,
  editability,
  { onAuditUpdate, onRelease, onTechnicalStatusUpdate, onTimingRefresh },
) {
  const [, setReadOnlyDialogAcknowledgement] = useState(0);
  const [startAnalysisDecisionState, setStartAnalysisDecisionState] = useState(() => ({
    auditNumber: String(auditNumber),
    value: getStartAnalysisDecision(auditNumber),
  }));
  const [isSavingStartDecision, setIsSavingStartDecision] = useState(false);
  const [isReleaseDialogOpen, setIsReleaseDialogOpen] = useState(false);
  const [isAssumeDialogOpen, setIsAssumeDialogOpen] = useState(false);
  const [isFinalizeDialogOpen, setIsFinalizeDialogOpen] = useState(false);
  const [isUndoFinalizeDialogOpen, setIsUndoFinalizeDialogOpen] = useState(false);
  const [isSendToAnotherGroupDialogOpen, setIsSendToAnotherGroupDialogOpen] = useState(false);
  const [startAnalysisError, setStartAnalysisError] = useState("");
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState("");
  const [isForwarding, setIsForwarding] = useState(false);
  const [forwardingError, setForwardingError] = useState("");
  const [isReleasing, setIsReleasing] = useState(false);
  const [releaseError, setReleaseError] = useState("");
  const sessionUsername = useAuthenticatedSessionValue("username", "");
  const {
    isReadOnly,
    status,
    statusCode,
    message,
    responsibleUsername,
    finalizedGroupSequence,
    requiresStartConfirmation,
    isTechnicalGroup,
    isResolved,
    refresh,
  } = editability;
  const startAnalysisDecision =
    startAnalysisDecisionState.auditNumber === String(auditNumber)
      ? startAnalysisDecisionState.value
      : getStartAnalysisDecision(auditNumber);
  const analysisWasNotStarted = requiresStartConfirmation && startAnalysisDecision === "declined";
  const effectiveReadOnly = isReadOnly || analysisWasNotStarted;
  const effectiveReadOnlyMessage = analysisWasNotStarted ? AUDIT_NOT_STARTED_MESSAGE : message;
  const isReadOnlyDialogOpen =
    isResolved &&
    effectiveReadOnly &&
    !analysisWasNotStarted &&
    shouldShowAuditReadOnlyDialog(auditNumber);
  const isStartAnalysisDialogOpen =
    isResolved &&
    !isReadOnly &&
    requiresStartConfirmation &&
    !startAnalysisDecision &&
    shouldShowStartAnalysisDialog(auditNumber);
  const isAssumingUnassignedAudit = status === "Em auditoria";
  const canReleaseAudit = Boolean(
    sessionUsername && responsibleUsername?.toUpperCase() === sessionUsername.toUpperCase(),
  );
  const isWaitingForAudit = statusCode === "G" || status?.toUpperCase() === "AGUARDANDO AUDITORIA";
  const isInAudit = statusCode === "A" || status?.toUpperCase() === "EM AUDITORIA";

  async function startAnalysis(value) {
    setIsSavingStartDecision(true);
    setStartAnalysisError("");
    try {
      const result = await saveStartAnalysisDecision(auditNumber, value);
      setIsAssumeDialogOpen(false);
      setStartAnalysisDecision(auditNumber, value);
      setStartAnalysisDecisionState({ auditNumber: String(auditNumber), value });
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

  async function releaseAudit() {
    setIsReleasing(true);
    setReleaseError("");
    try {
      const result = await releaseAuditAssumption(auditNumber);
      if (result.audit) updateCachedAudit(auditNumber, result.audit);
      onTimingRefresh?.();
      setIsReleaseDialogOpen(false);
      onRelease();
    } catch (error) {
      setReleaseError(error.message);
    } finally {
      setIsReleasing(false);
    }
  }

  async function finalizeAudit() {
    setIsFinalizing(true);
    setFinalizeError("");
    try {
      const result = await finalizeAuditAnalysis(auditNumber);
      if (result.audit) {
        updateCachedAudit(auditNumber, result.audit);
        onAuditUpdate(result.audit);
        onTechnicalStatusUpdate(result.audit.status);
      }
      setIsFinalizeDialogOpen(false);
      refresh?.();
      onTimingRefresh?.();
    } catch (error) {
      setFinalizeError(error.message);
    } finally {
      setIsFinalizing(false);
    }
  }

  async function undoFinalizeAudit() {
    setIsFinalizing(true);
    setFinalizeError("");
    try {
      const result = await undoFinalizeAuditAnalysis(auditNumber);
      if (result.audit) updateCachedAudit(auditNumber, result.audit);
      setIsUndoFinalizeDialogOpen(false);
      refresh?.();
      onTimingRefresh?.();
    } catch (error) {
      setFinalizeError(error.message);
    } finally {
      setIsFinalizing(false);
    }
  }

  async function forwardAudit(destinationGroup, observation) {
    setIsForwarding(true);
    setForwardingError("");
    try {
      const result = await forwardAuditToAnotherGroup(auditNumber, destinationGroup, observation);
      if (result.audit) {
        updateCachedAudit(auditNumber, result.audit);
        onAuditUpdate(result.audit);
        onTechnicalStatusUpdate(result.audit.status);
      }
      setStartAnalysisDecision(auditNumber, "");
      setStartAnalysisDecisionState({ auditNumber: String(auditNumber), value: "" });
      setIsSendToAnotherGroupDialogOpen(false);
      refresh?.();
      onTimingRefresh?.();
    } catch (error) {
      setForwardingError(error.message);
    } finally {
      setIsForwarding(false);
    }
  }

  function acknowledgeReadOnly() {
    acknowledgeAuditReadOnlyDialog(auditNumber);
    setReadOnlyDialogAcknowledgement((value) => value + 1);
  }

  return {
    acknowledgeReadOnly,
    canAssumeAudit: Boolean(
      isResolved &&
      requiresStartConfirmation &&
      startAnalysisDecision !== "started" &&
      (!isReadOnly || analysisWasNotStarted),
    ),
    canFinalizeAudit: canReleaseAudit && !effectiveReadOnly,
    canReleaseAudit: canReleaseAudit && !effectiveReadOnly,
    canSendToAnotherGroup: Boolean(
      isResolved &&
      ((isTechnicalGroup && isWaitingForAudit) ||
        (isTechnicalGroup && isInAudit && !responsibleUsername) ||
        (canReleaseAudit && isInAudit)),
    ),
    canUndoFinalizeAudit: Boolean(finalizedGroupSequence),
    effectiveReadOnly,
    effectiveReadOnlyMessage,
    finalizeAudit,
    finalizeError,
    forwardAudit,
    forwardingError,
    isAssumeDialogOpen,
    isAssumingUnassignedAudit,
    isFinalizeDialogOpen,
    isFinalizing,
    isForwarding,
    isReadOnlyDialogOpen,
    isReleaseDialogOpen,
    isReleasing,
    isSavingStartDecision,
    isSendToAnotherGroupDialogOpen,
    isStartAnalysisDialogOpen,
    isUndoFinalizeDialogOpen,
    openAssumeDialog: () => {
      setStartAnalysisError("");
      setIsAssumeDialogOpen(true);
    },
    openFinalizeDialog: () => {
      setFinalizeError("");
      setIsFinalizeDialogOpen(true);
    },
    openReleaseDialog: () => setIsReleaseDialogOpen(true),
    openSendToAnotherGroupDialog: () => setIsSendToAnotherGroupDialogOpen(true),
    openUndoFinalizeDialog: () => {
      setFinalizeError("");
      setIsUndoFinalizeDialogOpen(true);
    },
    releaseAudit,
    releaseError,
    startAnalysisError,
    setIsReleaseDialogOpen,
    setIsSendToAnotherGroupDialogOpen,
    setIsFinalizeDialogOpen,
    setIsUndoFinalizeDialogOpen,
    startAnalysis,
    status,
    statusCode,
    undoFinalizeAudit,
  };
}
