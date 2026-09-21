import { AuditAnalysisTimingContext } from "./auditAnalysisTimingContextStore";

export function AuditAnalysisTimingProvider({ value, children }) {
  return (
    <AuditAnalysisTimingContext.Provider value={value}>
      {children}
    </AuditAnalysisTimingContext.Provider>
  );
}
