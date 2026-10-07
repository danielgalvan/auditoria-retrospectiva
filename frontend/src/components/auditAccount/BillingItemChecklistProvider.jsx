import { BillingItemChecklistContext, DEFAULT_CHECKLIST } from "./billingItemChecklistContext";

export function BillingItemChecklistProvider({ value = DEFAULT_CHECKLIST, children }) {
  return (
    <BillingItemChecklistContext.Provider value={value}>
      {children}
    </BillingItemChecklistContext.Provider>
  );
}
