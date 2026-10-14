import { PendingIssueActionsContext } from "./pendingIssueActionsStore";

export function PendingIssueActionsProvider({ value, children }) {
  return (
    <PendingIssueActionsContext.Provider value={value}>
      {children}
    </PendingIssueActionsContext.Provider>
  );
}
