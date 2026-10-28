import { createContext } from "react";

export const BillingItemBatchJobsContext = createContext(null);

export const EMPTY_BATCH_CONTEXT = {
  jobs: [],
  activeJobForAudit: null,
  activeAuditLock: null,
  isAuditLockLoading: false,
  dismissedIds: [],
  dismissJob: () => {},
};
