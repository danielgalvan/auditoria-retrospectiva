import { createContext } from "react";

export const AuditOccurrenceProtocolsContext = createContext({
  protocols: [],
  onOpenProtocol: null,
});
