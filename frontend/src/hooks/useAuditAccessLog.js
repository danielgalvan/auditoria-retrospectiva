import { useCallback, useEffect, useState } from "react";

import {
  endAuditAccessLog,
  heartbeatAuditAccessLog,
  startAuditAccessLog,
} from "../services/audit/workflow/auditAccessLogService";

const HEARTBEAT_INTERVAL_MS = 10 * 60 * 1000;
const pendingExitTimers = new Map();

export function useAuditAccessLog(auditNumber, accessType, auditGroupSequence, isReady) {
  const [state, setState] = useState({ requestKey: "", status: "idle", error: "" });
  const [retryVersion, setRetryVersion] = useState(0);
  const retry = useCallback(() => setRetryVersion((value) => value + 1), []);
  const accessNumber = String(auditNumber || "");
  const hasAccessRequest = Boolean(accessNumber && isReady && accessType);
  const requestKey = JSON.stringify([
    accessNumber,
    accessType,
    auditGroupSequence,
    isReady,
    retryVersion,
  ]);
  const visibleState =
    state.requestKey === requestKey
      ? state
      : { status: hasAccessRequest ? "starting" : "idle", error: "" };

  useEffect(() => {
    if (!hasAccessRequest) return undefined;

    let disposed = false;
    let started = false;
    let exitRequested = false;
    let heartbeatTimer;
    let delayedExitTimer;
    const accessKey = JSON.stringify([accessNumber, accessType, auditGroupSequence]);
    const updateState = (status, error = "") => {
      if (!disposed) setState({ requestKey, status, error });
    };
    const pendingExitTimer = pendingExitTimers.get(accessKey);
    if (pendingExitTimer) {
      window.clearTimeout(pendingExitTimer);
      pendingExitTimers.delete(accessKey);
    }
    const exit = (keepalive) => {
      if (!started || exitRequested) return;
      exitRequested = true;
      void endAuditAccessLog(accessNumber, { keepalive }).catch(() => {});
    };

    const heartbeat = async () => {
      if (!started || disposed) return;
      try {
        const result = await heartbeatAuditAccessLog(accessNumber);
        if (!disposed && result?.active === false && !result?.pending) {
          updateState("starting");
          try {
            await startAuditAccessLog(accessNumber, accessType);
            if (disposed) return;
            exitRequested = false;
            updateState("active");
          } catch (error) {
            updateState("error", error.message);
          }
        }
      } catch {
        // O próximo sinal ou o evento de retorno tentará atualizar a presença novamente.
      }
    };

    const onPageHide = () => exit(true);
    const onPageShow = () => {
      if (document.visibilityState === "visible") void heartbeat();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void heartbeat();
    };

    delayedExitTimer = window.setTimeout(() => {
      updateState("starting");
      startAuditAccessLog(accessNumber, accessType)
        .then(() => {
          started = true;
          if (disposed) {
            exit(true);
            return;
          }
          updateState("active");
          heartbeatTimer = window.setInterval(heartbeat, HEARTBEAT_INTERVAL_MS);
          window.addEventListener("pagehide", onPageHide);
          window.addEventListener("pageshow", onPageShow);
          document.addEventListener("visibilitychange", onVisibilityChange);
        })
        .catch((error) => {
          updateState("error", error.message);
        });
    }, 0);

    return () => {
      disposed = true;
      window.clearTimeout(delayedExitTimer);
      window.clearInterval(heartbeatTimer);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (started) {
        const timer = window.setTimeout(() => {
          pendingExitTimers.delete(accessKey);
          exit(true);
        }, 250);
        pendingExitTimers.set(accessKey, timer);
      }
    };
  }, [accessNumber, accessType, auditGroupSequence, hasAccessRequest, requestKey]);

  return {
    error: visibleState.error,
    isActive: visibleState.status === "active",
    isStarting: visibleState.status === "starting",
    retry,
  };
}
