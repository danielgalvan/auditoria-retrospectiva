import { useContext } from "react";

import { PendingIssueActionsContext } from "./pendingIssueActionsStore";

export function usePendingIssueActions() {
  return useContext(PendingIssueActionsContext);
}
