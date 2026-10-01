import { useEffect, useState } from "react";

import { getInternalAuditMessagePendingCount } from "../services/internalAuditMessagesService";

export function useInternalAuditMessagePendingCount(analysisSequence) {
  const [result, setResult] = useState({
    analysisSequence: null,
    pendingCount: 0,
  });

  useEffect(() => {
    let active = true;

    if (analysisSequence) {
      getInternalAuditMessagePendingCount(analysisSequence)
        .then((response) => {
          if (!active) return;
          const count = Number(response?.pendingCount);
          setResult({
            analysisSequence,
            pendingCount: Number.isFinite(count) ? Math.max(0, count) : 0,
          });
        })
        .catch(() => {
          if (!active) return;
          setResult({ analysisSequence, pendingCount: 0 });
        });
    }

    return () => {
      active = false;
    };
  }, [analysisSequence]);

  if (result.analysisSequence !== analysisSequence) {
    return { pendingCount: 0 };
  }

  return { pendingCount: result.pendingCount };
}
