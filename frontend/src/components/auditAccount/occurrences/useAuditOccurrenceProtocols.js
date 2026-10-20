import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { getAuditOccurrenceProtocols } from "../../../services/audit/occurrenceProtocolsService";
import { AuditOccurrenceProtocolsContext } from "./auditOccurrenceProtocolsContext";

export function useAuditOccurrenceProtocols(auditNumber) {
  const [protocols, setProtocols] = useState([]);
  const requestSequence = useRef(0);
  const refreshProtocols = useCallback(async () => {
    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    try {
      const result = await getAuditOccurrenceProtocols();
      const nextProtocols = Array.isArray(result) ? result : [];
      if (requestId === requestSequence.current) setProtocols(nextProtocols);
      return nextProtocols;
    } catch {
      if (requestId === requestSequence.current) setProtocols([]);
      return [];
    }
  }, []);

  useEffect(() => {
    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    Promise.resolve()
      .then(() => getAuditOccurrenceProtocols())
      .then((result) => {
        if (requestId === requestSequence.current) {
          setProtocols(Array.isArray(result) ? result : []);
        }
      })
      .catch(() => {
        if (requestId === requestSequence.current) setProtocols([]);
      });
    return () => {
      requestSequence.current += 1;
    };
  }, [auditNumber]);
  return { protocols, refreshProtocols };
}

export function useAuditOccurrenceProtocolActions() {
  return useContext(AuditOccurrenceProtocolsContext);
}
