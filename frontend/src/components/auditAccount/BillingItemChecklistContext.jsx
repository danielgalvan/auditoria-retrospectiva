import { createContext, useContext } from "react";

const DEFAULT_CHECKLIST = {
  checkedByKey: new Map(),
  toggleItem: () => {},
  isLoading: true,
  error: "",
  isUpdating: false,
  isComplete: false,
  checkedCount: 0,
  totalCount: 0,
  hasTransaction: false,
};

const BillingItemChecklistContext = createContext(DEFAULT_CHECKLIST);

export function BillingItemChecklistProvider({ value, children }) {
  return (
    <BillingItemChecklistContext.Provider value={value || DEFAULT_CHECKLIST}>
      {children}
    </BillingItemChecklistContext.Provider>
  );
}

export function useBillingItemChecklistContext() {
  return useContext(BillingItemChecklistContext);
}
