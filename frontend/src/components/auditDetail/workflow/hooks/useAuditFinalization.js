import { useState } from "react";

import {
  finalizeAuditAnalysis,
  undoFinalizeAuditAnalysis,
} from "../../../../services/audit/workflow/auditEditabilityService";
import { updateCachedAudit } from "../../../../services/audit/listing/auditSelectionService";

export function useAuditFinalization(auditNumber, refresh, callbacks) {
  const { onAuditUpdate, onTechnicalStatusUpdate, onTimingRefresh, onFinalized } = callbacks;
  const [isFinalizeDialogOpen, setIsFinalizeDialogOpen] = useState(false);
  const [isUndoFinalizeDialogOpen, setIsUndoFinalizeDialogOpen] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState("");

  function openFinalizeDialog() {
    setFinalizeError("");
    setIsFinalizeDialogOpen(true);
  }

  function openUndoFinalizeDialog() {
    setFinalizeError("");
    setIsUndoFinalizeDialogOpen(true);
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
      onFinalized?.(result.audit);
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

  return {
    finalizeAudit,
    finalizeError,
    isFinalizeDialogOpen,
    isFinalizing,
    isUndoFinalizeDialogOpen,
    openFinalizeDialog,
    openUndoFinalizeDialog,
    setIsFinalizeDialogOpen,
    setIsUndoFinalizeDialogOpen,
    undoFinalizeAudit,
  };
}
