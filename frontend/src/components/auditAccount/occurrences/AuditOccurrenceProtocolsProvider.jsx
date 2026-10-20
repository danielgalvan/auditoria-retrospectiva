import { useMemo } from "react";

import { AuditOccurrenceProtocolsContext } from "./auditOccurrenceProtocolsContext";

function AuditOccurrenceProtocolsProvider({ protocols, onOpenProtocol, children }) {
  const value = useMemo(() => ({ protocols, onOpenProtocol }), [protocols, onOpenProtocol]);
  return (
    <AuditOccurrenceProtocolsContext.Provider value={value}>
      {children}
    </AuditOccurrenceProtocolsContext.Provider>
  );
}

export default AuditOccurrenceProtocolsProvider;
