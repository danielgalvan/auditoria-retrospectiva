import { ItemOpinionsActionsContext } from "./itemOpinionsActionsContextValue.js";

export function ItemOpinionsActionsProvider({ value, children }) {
  return (
    <ItemOpinionsActionsContext.Provider value={value}>
      {children}
    </ItemOpinionsActionsContext.Provider>
  );
}
