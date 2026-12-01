import { useState } from "react";

import {
  forwardAuditToAnotherGroup,
  returnAuditToNursing as returnAuditToNursingRequest,
} from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";

export function useAuditForwarding(auditNumber, refresh, callbacks, clearStartAnalysisDecision) {
  const { onAuditUpdate, onReturnedToNursing, onTechnicalStatusUpdate, onTimingRefresh } =
    callbacks;
  const [isSendToAnotherGroupDialogOpen, setIsSendToAnotherGroupDialogOpen] = useState(false);
  const [isForwarding, setIsForwarding] = useState(false);
  const [forwardingError, setForwardingError] = useState("");
  const [isReturnToNursingDialogOpen, setIsReturnToNursingDialogOpen] = useState(false);
  const [isReturningToNursing, setIsReturningToNursing] = useState(false);
  const [returnToNursingError, setReturnToNursingError] = useState("");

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
      clearStartAnalysisDecision();
      setIsSendToAnotherGroupDialogOpen(false);
      refresh?.();
      onTimingRefresh?.();
    } catch (error) {
      setForwardingError(error.message);
    } finally {
      setIsForwarding(false);
    }
  }

  async function returnAuditToNursing() {
    setIsReturningToNursing(true);
    setReturnToNursingError("");
    try {
      const result = await returnAuditToNursingRequest(auditNumber);
      if (result.audit) {
        updateCachedAudit(auditNumber, result.audit);
        onAuditUpdate(result.audit);
        onTechnicalStatusUpdate(result.audit.status);
      }
      clearStartAnalysisDecision();
      setIsReturnToNursingDialogOpen(false);
      refresh?.();
      onTimingRefresh?.();
      onReturnedToNursing?.();
    } catch (error) {
      setReturnToNursingError(error.message);
    } finally {
      setIsReturningToNursing(false);
    }
  }

  return {
    forwardAudit,
    forwardingError,
    isForwarding,
    isSendToAnotherGroupDialogOpen,
    isReturnToNursingDialogOpen,
    isReturningToNursing,
    returnToNursingError,
    openSendToAnotherGroupDialog: () => setIsSendToAnotherGroupDialogOpen(true),
    openReturnToNursingDialog: () => {
      setReturnToNursingError("");
      setIsReturnToNursingDialogOpen(true);
    },
    returnAuditToNursing,
    setIsSendToAnotherGroupDialogOpen,
    setIsReturnToNursingDialogOpen,
  };
}
