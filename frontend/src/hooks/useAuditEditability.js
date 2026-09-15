import { useEffect, useState } from "react";

import { getAuditEditability } from "../services/auditEditabilityService";
import {
  AUDIT_NOT_STARTED_MESSAGE,
  getStartAnalysisDecision,
  getStoredAudit,
  isAuditReadOnly,
  storeReadOnlyAuditMessage,
} from "../utils/auditEditability";

export function useAuditEditability(auditNumber) {
  const startWasDeclined = getStartAnalysisDecision(auditNumber) === "declined";
  const [state, setState] = useState(() => ({
    isReadOnly: isAuditReadOnly(getStoredAudit(auditNumber)?.status) || startWasDeclined,
    status: getStoredAudit(auditNumber)?.status || "",
    statusCode: "",
    message: startWasDeclined ? AUDIT_NOT_STARTED_MESSAGE : "",
    requiresStartConfirmation: false,
    isResolved: false,
  }));

  useEffect(() => {
    let active = true;
    const startWasDeclined = getStartAnalysisDecision(auditNumber) === "declined";
    const fallback = isAuditReadOnly(getStoredAudit(auditNumber)?.status) || startWasDeclined;

    getAuditEditability(auditNumber)
      .then((editability) => {
        if (active) {
          const analysisWasNotStarted = editability.requiresStartConfirmation
            && getStartAnalysisDecision(auditNumber) === "declined";
          const message = analysisWasNotStarted
            ? AUDIT_NOT_STARTED_MESSAGE
            : editability.message || "";
          storeReadOnlyAuditMessage(auditNumber, message);
          setState({
            isReadOnly: Boolean(editability.readOnly) || analysisWasNotStarted,
            status: editability.status || "",
            statusCode: editability.statusCode || "",
            message,
            requiresStartConfirmation: Boolean(editability.requiresStartConfirmation),
            isResolved: true,
          });
        }
      })
      .catch(() => {
        if (active) {
          const message = startWasDeclined ? AUDIT_NOT_STARTED_MESSAGE : "";
          storeReadOnlyAuditMessage(auditNumber, message);
          setState({ isReadOnly: fallback, status: getStoredAudit(auditNumber)?.status || "", statusCode: "", message, requiresStartConfirmation: false, isResolved: true });
        }
      });

    return () => { active = false; };
  }, [auditNumber]);

  return state;
}
