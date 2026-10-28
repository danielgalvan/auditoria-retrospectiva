import { useContext } from "react";

import { BillingItemBatchJobsContext, EMPTY_BATCH_CONTEXT } from "./billingItemBatchJobsContext";

export function useBillingItemBatchJobs() {
  return useContext(BillingItemBatchJobsContext) || EMPTY_BATCH_CONTEXT;
}
