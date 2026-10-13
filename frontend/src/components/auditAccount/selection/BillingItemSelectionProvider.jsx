import { BillingItemSelectionContext } from "./billingItemSelectionContext";

export function BillingItemSelectionProvider({ value, children }) {
  return (
    <BillingItemSelectionContext.Provider value={value}>
      {children}
    </BillingItemSelectionContext.Provider>
  );
}
