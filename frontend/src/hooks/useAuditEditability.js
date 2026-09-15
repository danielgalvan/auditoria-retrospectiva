import { useEffect, useState } from "react";

import { getAuditEditability } from "../services/auditEditabilityService";
import { getStoredAudit, isAuditReadOnly } from "../utils/auditEditability";

export function useAuditEditability(auditNumber) {
  const [state, setState] = useState(() => ({
    isReadOnly: isAuditReadOnly(getStoredAudit(auditNumber)?.status),
    status: getStoredAudit(auditNumber)?.status || "",
    statusCode: "",
    isResolved: false,
  }));

  useEffect(() => {
    let active = true;
    const fallback = isAuditReadOnly(getStoredAudit(auditNumber)?.status);

    getAuditEditability(auditNumber)
      .then((editability) => {
        if (active) setState({ isReadOnly: Boolean(editability.readOnly), status: editability.status || "", statusCode: editability.statusCode || "", isResolved: true });
      })
      .catch(() => {
        if (active) setState({ isReadOnly: fallback, status: getStoredAudit(auditNumber)?.status || "", statusCode: "", isResolved: true });
      });

    return () => { active = false; };
  }, [auditNumber]);

  return state;
}
