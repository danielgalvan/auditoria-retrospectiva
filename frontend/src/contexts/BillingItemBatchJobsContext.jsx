import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";

import {
  BILLING_ITEM_BATCH_CHANGED_EVENT,
  getAuditBillingItemBatchLock,
  getAuditBillingItemBatches,
} from "../services/audit/items/billingItemsService";
import { getAuthenticatedSession } from "../utils/authenticatedSession";
import { BillingItemBatchJobsContext } from "./billingItemBatchJobsContext";

const DISMISSED_BATCHES_KEY = "dismissedBillingItemBatchNotices";

function readDismissedIds() {
  try {
    return JSON.parse(window.localStorage.getItem(DISMISSED_BATCHES_KEY) || "[]");
  } catch {
    return [];
  }
}

export function BillingItemBatchJobsProvider({ children }) {
  const location = useLocation();
  const [jobs, setJobs] = useState([]);
  const [auditLockState, setAuditLockState] = useState({ key: "", operation: null });
  const [dismissedIds, setDismissedIds] = useState(readDismissedIds);
  const session = getAuthenticatedSession();
  const connection = session?.connection || "";
  const username = session?.username || "";
  const currentAuditNumber = Number(
    location.pathname.match(/^\/audits\/(\d+)\/audit\/?$/)?.[1] || 0,
  );
  const auditLockKey =
    connection && currentAuditNumber ? `${connection}:${currentAuditNumber}` : "";
  const hasActiveBatch = jobs.some((job) => ["queued", "running"].includes(job.status));

  const refreshJobs = useCallback(async () => {
    if (!connection || !username) {
      setJobs([]);
      return [];
    }
    try {
      const nextJobs = await getAuditBillingItemBatches();
      setJobs(nextJobs);
      return nextJobs;
    } catch {
      return [];
    }
  }, [connection, username]);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => void refreshJobs(), 0);
    const onBatchChanged = (event) => {
      const job = event.detail;
      if (!job?.operationId) return;
      setJobs((current) => [
        job,
        ...current.filter((item) => item.operationId !== job.operationId),
      ]);
      void refreshJobs();
    };
    const onFocus = () => void refreshJobs();
    window.addEventListener(BILLING_ITEM_BATCH_CHANGED_EVENT, onBatchChanged);
    window.addEventListener("focus", onFocus);
    const pollMilliseconds = hasActiveBatch ? 1800 : 15000;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refreshJobs();
    }, pollMilliseconds);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
      window.removeEventListener(BILLING_ITEM_BATCH_CHANGED_EVENT, onBatchChanged);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshJobs, hasActiveBatch]);

  useEffect(() => {
    if (!auditLockKey) return undefined;

    let cancelled = false;
    const refreshLock = async () => {
      try {
        const result = await getAuditBillingItemBatchLock(currentAuditNumber);
        if (!cancelled) {
          setAuditLockState({
            key: auditLockKey,
            operation: result.locked ? result.operation : null,
          });
        }
      } catch {
        // Mantém o estado anterior e tenta novamente no próximo ciclo.
      }
    };
    void refreshLock();
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refreshLock();
    }, 1800);
    window.addEventListener("focus", refreshLock);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshLock);
    };
  }, [auditLockKey, currentAuditNumber]);

  const activeAuditLock = auditLockState.key === auditLockKey ? auditLockState.operation : null;

  const activeJobForAudit = useMemo(
    () =>
      jobs.find(
        (job) =>
          Number(job.auditNumber) === currentAuditNumber &&
          ["queued", "running"].includes(job.status),
      ) || null,
    [currentAuditNumber, jobs],
  );

  const dismissJob = useCallback((operationId) => {
    setDismissedIds((current) => {
      const next = [...new Set([...current, operationId])];
      window.localStorage.setItem(DISMISSED_BATCHES_KEY, JSON.stringify(next.slice(-100)));
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      jobs,
      activeJobForAudit,
      activeAuditLock,
      isAuditLockLoading: Boolean(auditLockKey && auditLockState.key !== auditLockKey),
      dismissedIds,
      dismissJob,
    }),
    [
      jobs,
      activeJobForAudit,
      activeAuditLock,
      auditLockKey,
      auditLockState.key,
      dismissedIds,
      dismissJob,
    ],
  );

  return (
    <BillingItemBatchJobsContext.Provider value={value}>
      {children}
    </BillingItemBatchJobsContext.Provider>
  );
}
