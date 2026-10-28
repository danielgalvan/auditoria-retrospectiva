import { createContext, useContext } from "react";

export const ItemOpinionsActionsContext = createContext({ onOpenItemOpinions: null });

export function useItemOpinionsActions() {
  return useContext(ItemOpinionsActionsContext);
}
