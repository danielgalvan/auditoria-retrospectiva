import { useEffect, useState } from "react";

import { getInternalAuditMessageNotificationCounts } from "../services/messages/internal/internalAuditMessagesService";

export function useInternalAuditMessagePendingCount(analysisSequence) {
  const [result, setResult] = useState({
    analysisSequence: null,
    pendingCount: 0,
    receivedCount: 0,
  });

  useEffect(() => {
    let active = true;

    if (analysisSequence) {
      getInternalAuditMessageNotificationCounts(analysisSequence)
        .then((response) => {
          if (!active) return;
          const count = Number(response?.pendingCount);
          const receivedCount = Number(response?.receivedCount);
          setResult({
            analysisSequence,
            pendingCount: Number.isFinite(count) ? Math.max(0, count) : 0,
            receivedCount: Number.isFinite(receivedCount) ? Math.max(0, receivedCount) : 0,
          });
        })
        .catch(() => {
          if (!active) return;
          setResult({ analysisSequence, pendingCount: 0, receivedCount: 0 });
        });
    }

    return () => {
      active = false;
    };
  }, [analysisSequence]);

  if (result.analysisSequence !== analysisSequence) {
    return { pendingCount: 0, receivedCount: 0 };
  }

  return { pendingCount: result.pendingCount, receivedCount: result.receivedCount };
}
