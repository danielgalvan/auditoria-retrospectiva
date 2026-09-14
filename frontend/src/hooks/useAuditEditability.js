import { useEffect, useState } from "react";

import { getAuditEditability } from "../services/auditEditabilityService";
import { getStoredAudit, isAuditReadOnly } from "../utils/auditEditability";

export function useAuditEditability(auditNumber) {
  const [state, setState] = useState(() => ({
    isReadOnly: isAuditReadOnly(getStoredAudit(auditNumber)?.status),
    isResolved: false,
  }));

  useEffect(() => {
    let active = true;
    const fallback = isAuditReadOnly(getStoredAudit(auditNumber)?.status);

    getAuditEditability(auditNumber)
      .then((editability) => {
        if (active) setState({ isReadOnly: Boolean(editability.readOnly), isResolved: true });
      })
      .catch(() => {
        if (active) setState({ isReadOnly: fallback, isResolved: true });
      });

    return () => { active = false; };
  }, [auditNumber]);

  return state;
}
