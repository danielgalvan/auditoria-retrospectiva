import { useCallback, useEffect, useState } from "react";

import { getAuditAnalysisTiming } from "../../../services/audit/context/auditAnalysisTimingService";

const emptyTiming = {
  currentGroup: "",
  groupAnalysisTime: "",
  auditorAnalysisTime: "",
  totalAnalysisTime: "",
};

export function useAuditAnalysisTiming(auditNumber) {
  const [timing, setTiming] = useState(emptyTiming);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;

    getAuditAnalysisTiming(auditNumber)
      .then((data) => {
        if (active) setTiming({ ...emptyTiming, ...data });
      })
      .catch(() => {
        if (active) setTiming(emptyTiming);
      });

    return () => {
      active = false;
    };
  }, [auditNumber, refreshVersion]);

  return {
    ...timing,
    refresh: useCallback(() => setRefreshVersion((version) => version + 1), []),
  };
}
