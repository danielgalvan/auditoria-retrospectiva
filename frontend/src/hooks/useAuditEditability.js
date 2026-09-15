import { useEffect, useState } from "react";

import { getAuditEditability } from "../services/auditEditabilityService";
import {
  getStoredAudit,
  isAuditReadOnly,
  storeReadOnlyAuditMessage,
} from "../utils/auditEditability";

export function useAuditEditability(auditNumber) {
  const [state, setState] = useState(() => ({
    isReadOnly: isAuditReadOnly(getStoredAudit(auditNumber)?.status),
    status: getStoredAudit(auditNumber)?.status || "",
    statusCode: "",
    message: "",
    isResolved: false,
  }));

  useEffect(() => {
    let active = true;
    const fallback = isAuditReadOnly(getStoredAudit(auditNumber)?.status);

    getAuditEditability(auditNumber)
      .then((editability) => {
        if (active) {
          storeReadOnlyAuditMessage(auditNumber, editability.message || "");
          setState({
            isReadOnly: Boolean(editability.readOnly),
            status: editability.status || "",
            statusCode: editability.statusCode || "",
            message: editability.message || "",
            isResolved: true,
          });
        }
      })
      .catch(() => {
        if (active) {
          storeReadOnlyAuditMessage(auditNumber, "");
          setState({ isReadOnly: fallback, status: getStoredAudit(auditNumber)?.status || "", statusCode: "", message: "", isResolved: true });
        }
      });

    return () => { active = false; };
  }, [auditNumber]);

  return state;
}
