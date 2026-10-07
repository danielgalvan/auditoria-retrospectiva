import { useContext } from "react";

import { BillingItemChecklistContext } from "./billingItemChecklistContext";

export function useBillingItemChecklistContext() {
  return useContext(BillingItemChecklistContext);
}
