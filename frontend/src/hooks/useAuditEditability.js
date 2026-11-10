import { useCallback, useEffect, useState } from "react";

import { getAuditEditability } from "../services/audit/workflow/auditEditabilityService";
import { useAuthenticatedSessionValue } from "../utils/authenticatedSession";
import {
  AUDIT_NOT_STARTED_MESSAGE,
  getStartAnalysisDecision,
  getStoredAudit,
  isAuditReadOnly,
  storeReadOnlyAuditMessage,
} from "../utils/auditEditability";

export function useAuditEditability(auditNumber) {
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const startWasDeclined = getStartAnalysisDecision(auditNumber) === "declined";
  const [state, setState] = useState(() => ({
    isReadOnly: isAuditReadOnly(getStoredAudit(auditNumber)?.status) || startWasDeclined,
    status: getStoredAudit(auditNumber)?.status || "",
    statusCode: "",
    isTechnicalGroup: false,
    isMedicalGroup: false,
    isFinalized: false,
    isResponsible: false,
    canForward: false,
    requiresResponsibleChoice: false,
    auditGroupSequence: null,
    finalizedGroupSequence: null,
    finalizedGroupNumber: null,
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
          const analysisWasNotStarted =
            editability.requiresStartConfirmation &&
            getStartAnalysisDecision(auditNumber) === "declined";
          const message = analysisWasNotStarted
            ? AUDIT_NOT_STARTED_MESSAGE
            : editability.message || "";
          storeReadOnlyAuditMessage(auditNumber, message);
          setState({
            isReadOnly: Boolean(editability.readOnly) || analysisWasNotStarted,
            status: editability.status || "",
            statusCode: editability.statusCode || "",
            isTechnicalGroup: Boolean(editability.isTechnicalGroup),
            isMedicalGroup: Boolean(editability.isMedicalGroup),
            isFinalized: Boolean(editability.isFinalized),
            isResponsible: Boolean(editability.isResponsible),
            canForward: Boolean(editability.canForward),
            requiresResponsibleChoice: Boolean(editability.requiresResponsibleChoice),
            auditGroupSequence: editability.auditGroupSequence ?? null,
            finalizedGroupSequence: editability.finalizedGroupSequence || null,
            finalizedGroupNumber: editability.finalizedGroupNumber || null,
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
          setState({
            isReadOnly: fallback,
            status: getStoredAudit(auditNumber)?.status || "",
            statusCode: "",
            isTechnicalGroup: false,
            isMedicalGroup: false,
            isFinalized: false,
            isResponsible: false,
            canForward: false,
            requiresResponsibleChoice: false,
            auditGroupSequence: null,
            finalizedGroupSequence: null,
            finalizedGroupNumber: null,
            message,
            requiresStartConfirmation: false,
            isResolved: true,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [auditNumber, refreshVersion]);

  return {
    ...state,
    isReadOnly: state.isReadOnly || profileRole === "V",
    refresh: useCallback(() => setRefreshVersion((current) => current + 1), []),
  };
}
