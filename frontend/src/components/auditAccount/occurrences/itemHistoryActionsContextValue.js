import { createContext, useContext } from "react";

export const ItemHistoryActionsContext = createContext({ onOpenItemHistory: null });

export function useItemHistoryActions() {
  return useContext(ItemHistoryActionsContext);
}
