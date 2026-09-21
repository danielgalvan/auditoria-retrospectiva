import { useContext } from "react";

import { AuditAnalysisTimingContext } from "./auditAnalysisTimingContextStore";

export function useAuditAnalysisTimingContext() {
  return useContext(AuditAnalysisTimingContext);
}
