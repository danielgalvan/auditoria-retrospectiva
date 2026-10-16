import { useAuthenticatedSessionValue } from "../../../../utils/authenticatedSession";
import { useAuditFinalization } from "./useAuditFinalization";
import { useAuditForwarding } from "./useAuditForwarding";
import { useAuditRelease } from "./useAuditRelease";
import { useAuditStartDecision } from "./useAuditStartDecision";

/** Compõe permissões e ações menores para a tela de detalhe da auditoria. */
export function useAuditWorkflow(
  auditNumber,
  editability,
  { onAuditUpdate, onRelease, onTechnicalStatusUpdate, onTimingRefresh, onFinalized },
) {
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const roleIsReadOnly = profileRole === "V";
  const effectiveEditability = {
    ...editability,
    isReadOnly: Boolean(editability.isReadOnly || roleIsReadOnly),
  };
  const {
    isReadOnly,
    status,
    statusCode,
    responsibleUsername,
    finalizedGroupSequence,
    requiresStartConfirmation,
    isTechnicalGroup,
    isResolved,
    refresh,
  } = effectiveEditability;
  const {
    analysisWasNotStarted,
    clearStartAnalysisDecision,
    startAnalysisDecision,
    ...startDecision
  } = useAuditStartDecision(auditNumber, effectiveEditability, {
    onAuditUpdate,
    onTechnicalStatusUpdate,
    onTimingRefresh,
    onFinalized,
  });
  const finalization = useAuditFinalization(auditNumber, refresh, {
    onAuditUpdate,
    onTechnicalStatusUpdate,
    onTimingRefresh,
  });
  const release = useAuditRelease(auditNumber, onRelease, onTimingRefresh);
  const forwarding = useAuditForwarding(
    auditNumber,
    refresh,
    { onAuditUpdate, onTechnicalStatusUpdate, onTimingRefresh },
    clearStartAnalysisDecision,
  );
  const sessionUsername = useAuthenticatedSessionValue("username", "");
  const canReleaseAudit = Boolean(
    sessionUsername && responsibleUsername?.toUpperCase() === sessionUsername.toUpperCase(),
  );
  const isWaitingForAudit = statusCode === "G" || status?.toUpperCase() === "AGUARDANDO AUDITORIA";
  const isInAudit = statusCode === "A" || status?.toUpperCase() === "EM AUDITORIA";

  return {
    ...startDecision,
    ...finalization,
    ...release,
    ...forwarding,
    canAssumeAudit: Boolean(
      !roleIsReadOnly &&
      isResolved &&
      requiresStartConfirmation &&
      startAnalysisDecision !== "started" &&
      (!isReadOnly || analysisWasNotStarted),
    ),
    canFinalizeAudit: canReleaseAudit && !startDecision.effectiveReadOnly,
    canReleaseAudit: canReleaseAudit && !startDecision.effectiveReadOnly,
    canSendToAnotherGroup: Boolean(
      !roleIsReadOnly &&
      !startDecision.effectiveReadOnly &&
      isResolved &&
      ((isTechnicalGroup && isWaitingForAudit) ||
        (isTechnicalGroup && isInAudit && !responsibleUsername) ||
        (canReleaseAudit && isInAudit)),
    ),
    canUndoFinalizeAudit:
      Boolean(finalizedGroupSequence) && !roleIsReadOnly && !startDecision.effectiveReadOnly,
    effectiveReadOnly: startDecision.effectiveReadOnly,
    effectiveReadOnlyMessage: startDecision.effectiveReadOnlyMessage,
    isAssumingUnassignedAudit: status === "Em auditoria",
    isReadOnlyDialogOpen: startDecision.isReadOnlyDialogOpen,
    isStartAnalysisDialogOpen: startDecision.isStartAnalysisDialogOpen,
    status,
    statusCode,
  };
}
