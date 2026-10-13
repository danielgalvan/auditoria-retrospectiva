import { useContext } from "react";

import { BillingItemSelectionContext } from "./billingItemSelectionContext";

export function useBillingItemSelection() {
  return useContext(BillingItemSelectionContext);
}
