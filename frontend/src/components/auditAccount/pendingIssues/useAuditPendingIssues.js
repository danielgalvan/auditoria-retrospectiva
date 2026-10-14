import { useCallback, useEffect, useMemo, useState } from "react";

import { getAuditPendingIssues } from "../../../services/audit/pendingIssues/auditPendingIssuesService";
import { getPendingIssueCounts } from "./pendingIssueIdentity";

const EMPTY_ITEMS = [];

export function useAuditPendingIssues(auditNumber) {
  const [requestVersion, setRequestVersion] = useState(0);
  const [state, setState] = useState({
    auditNumber: null,
    items: [],
    isFinalized: false,
    isLoading: true,
    error: "",
  });

  useEffect(() => {
    let active = true;
    const requestedAuditNumber = String(auditNumber ?? "");
    getAuditPendingIssues(auditNumber)
      .then((response) => {
        if (active) {
          setState({
            auditNumber: requestedAuditNumber,
            items: response.items || [],
            isFinalized: Boolean(response.isFinalized),
            isLoading: false,
            error: "",
          });
        }
      })
      .catch((error) => {
        if (active) {
          setState({
            auditNumber: requestedAuditNumber,
            items: [],
            isFinalized: false,
            isLoading: false,
            error: error.message,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [auditNumber, requestVersion]);

  const refresh = useCallback(() => setRequestVersion((version) => version + 1), []);
  const isCurrentAudit = state.auditNumber === String(auditNumber ?? "");
  const items = isCurrentAudit ? state.items : EMPTY_ITEMS;
  const counts = useMemo(() => getPendingIssueCounts(items), [items]);

  return {
    items,
    isFinalized: isCurrentAudit && state.isFinalized,
    isLoading: !isCurrentAudit || state.isLoading,
    error: isCurrentAudit ? state.error : "",
    counts,
    refresh,
  };
}
