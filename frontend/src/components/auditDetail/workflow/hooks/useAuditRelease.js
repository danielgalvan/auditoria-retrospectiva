import { useState } from "react";

import { releaseAuditAssumption } from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";

export function useAuditRelease(auditNumber, onRelease, onTimingRefresh) {
  const [isReleaseDialogOpen, setIsReleaseDialogOpen] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);
  const [releaseError, setReleaseError] = useState("");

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

  return {
    isReleaseDialogOpen,
    isReleasing,
    openReleaseDialog: () => setIsReleaseDialogOpen(true),
    releaseAudit,
    releaseError,
    setIsReleaseDialogOpen,
  };
}
