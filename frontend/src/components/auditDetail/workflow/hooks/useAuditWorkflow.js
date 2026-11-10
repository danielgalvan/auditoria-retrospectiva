import { useAuthenticatedSessionValue } from "../../../../utils/authenticatedSession";
import { useAuditFinalization } from "./useAuditFinalization";
import { useAuditForwarding } from "./useAuditForwarding";
import { useAuditRelease } from "./useAuditRelease";
import { useAuditStartDecision } from "./useAuditStartDecision";

/** Compõe permissões e ações menores para a tela de detalhe da auditoria. */
export function useAuditWorkflow(
  auditNumber,
  editability,
  {
    onAuditUpdate,
    onRelease,
    onReturnedToNursing,
    onTechnicalStatusUpdate,
    onTimingRefresh,
    onFinalized,
  },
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
    finalizedGroupSequence,
    requiresStartConfirmation,
    isResponsible,
    isMedicalGroup,
    canForward,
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
    onFinalized,
  });
  const release = useAuditRelease(auditNumber, onRelease, onTimingRefresh);
  const forwarding = useAuditForwarding(
    auditNumber,
    refresh,
    { onAuditUpdate, onReturnedToNursing, onTechnicalStatusUpdate, onTimingRefresh },
    clearStartAnalysisDecision,
  );
  const canReleaseAudit = Boolean(isResponsible);
  const canSendToAnotherGroup = Boolean(
    !roleIsReadOnly && !startDecision.effectiveReadOnly && isResolved && canForward,
  );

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
    canSendToAnotherGroup,
    isResponsible: Boolean(isResponsible),
    isMedicalGroup: Boolean(isMedicalGroup),
    canReturnToNursing: canSendToAnotherGroup && Boolean(isMedicalGroup && isResponsible),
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
