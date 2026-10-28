import { ItemHistoryActionsContext } from "./itemHistoryActionsContextValue.js";

export function ItemHistoryActionsProvider({ value, children }) {
  return (
    <ItemHistoryActionsContext.Provider value={value}>
      {children}
    </ItemHistoryActionsContext.Provider>
  );
}
