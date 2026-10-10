import { useState } from "react";

import { forwardAuditToAnotherGroup } from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";

export function useAuditForwarding(auditNumber, refresh, callbacks, clearStartAnalysisDecision) {
  const { onAuditUpdate, onTechnicalStatusUpdate, onTimingRefresh } = callbacks;
  const [isSendToAnotherGroupDialogOpen, setIsSendToAnotherGroupDialogOpen] = useState(false);
  const [isForwarding, setIsForwarding] = useState(false);
  const [forwardingError, setForwardingError] = useState("");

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

  return {
    forwardAudit,
    forwardingError,
    isForwarding,
    isSendToAnotherGroupDialogOpen,
    openSendToAnotherGroupDialog: () => setIsSendToAnotherGroupDialogOpen(true),
    setIsSendToAnotherGroupDialogOpen,
  };
}
