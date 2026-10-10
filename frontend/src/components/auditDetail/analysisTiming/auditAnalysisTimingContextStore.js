import { createContext } from "react";

export const AuditAnalysisTimingContext = createContext({
  currentGroup: "",
  groupAnalysisTime: "",
  auditorAnalysisTime: "",
  totalAnalysisTime: "",
});
