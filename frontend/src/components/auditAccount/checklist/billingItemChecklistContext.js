import { createContext } from "react";

export const DEFAULT_CHECKLIST = {
  checkedByKey: new Map(),
  explicitlySetByKey: new Set(),
  toggleItem: () => {},
  isLoading: true,
  error: "",
  isUpdating: false,
  hasTransaction: false,
};

export const BillingItemChecklistContext = createContext(DEFAULT_CHECKLIST);
