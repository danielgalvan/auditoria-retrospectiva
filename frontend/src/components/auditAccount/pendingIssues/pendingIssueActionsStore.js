import { createContext } from "react";

export const PendingIssueActionsContext = createContext({
  counts: {},
  onOpenPendingIssues: null,
});
