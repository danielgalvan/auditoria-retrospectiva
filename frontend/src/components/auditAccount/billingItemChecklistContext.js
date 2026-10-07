import { createContext } from "react";

export const DEFAULT_CHECKLIST = {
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

export const BillingItemChecklistContext = createContext(DEFAULT_CHECKLIST);
