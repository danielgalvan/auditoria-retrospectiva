import { createContext, useContext } from "react";

const ItemOpinionsActionsContext = createContext({ onOpenItemOpinions: null });

export function ItemOpinionsActionsProvider({ value, children }) {
  return (
    <ItemOpinionsActionsContext.Provider value={value}>
      {children}
    </ItemOpinionsActionsContext.Provider>
  );
}

export function useItemOpinionsActions() {
  return useContext(ItemOpinionsActionsContext);
}
