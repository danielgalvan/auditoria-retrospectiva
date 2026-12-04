import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  getSecondConsultationBatch,
  previewSecondConsultationBatch,
  startSecondConsultationBatch,
} from "../../services/audit/listing/secondConsultationBatchService";
import { getAuthenticatedSession } from "../../utils/authenticatedSession";

function getStorageKey() {
  const session = getAuthenticatedSession();
  const connection = String(session?.connection || "").toUpperCase();
  const username = String(session?.username || "").toUpperCase();
  return `secondConsultationBatchIds:${connection}:${username}`;
}

function readBatchIds(key) {
  if (!key || typeof window === "undefined") return [];
  try {
    const values = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(values) ? values.filter((value) => typeof value === "string") : [];
  } catch {
    return [];
  }
}

function mergeJobs(current, updates) {
  const byId = new Map(current.map((job) => [job.jobKey, job]));
  updates.forEach((job) => byId.set(job.jobKey, { ...byId.get(job.jobKey), ...job }));
  return [...byId.values()].sort((left, right) =>
    String(right.createdAt || "").localeCompare(String(left.createdAt || "")),
  );
}

export default function useSecondConsultationBatch({ onCompleted } = {}) {
  const storageKey = getStorageKey();
  const [batchIds, setBatchIds] = useState(() => readBatchIds(storageKey));
  const restoredBatchIdsRef = useRef(new Set(readBatchIds(storageKey)));
  const [jobs, setJobs] = useState([]);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState("");
  const pollingRef = useRef(false);
  const jobsRef = useRef(jobs);
  const notifiedBatchIdsRef = useRef(new Set());
  const onCompletedRef = useRef(onCompleted);

  const activeJobs = useMemo(
    () => jobs.filter((job) => ["queued", "running"].includes(job.status)),
    [jobs],
  );

  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  useEffect(() => {
    onCompletedRef.current = onCompleted;
  }, [onCompleted]);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    window.localStorage.setItem(storageKey, JSON.stringify(batchIds));
  }, [batchIds, storageKey]);

  useEffect(() => {
    const completedJobs = jobs.filter(
      (job) => job.batchId && !["queued", "running"].includes(job.status),
    );
    completedJobs.forEach((job) => {
      if (notifiedBatchIdsRef.current.has(job.batchId)) return;
      notifiedBatchIdsRef.current.add(job.batchId);
      onCompletedRef.current?.(job);
    });
  }, [jobs]);

  const refreshJobs = useCallback(async () => {
    if (pollingRef.current || !batchIds.length) return;
    const knownJobs = new Map(jobsRef.current.map((job) => [job.batchId, job]));
    const idsToPoll = batchIds.filter((id) => {
      const status = knownJobs.get(id)?.status;
      return !status || ["queued", "running"].includes(status);
    });
    if (!idsToPoll.length) return;

    pollingRef.current = true;
    try {
      const responses = await Promise.allSettled(
        idsToPoll.map(async (batchId) => ({
          ...((await getSecondConsultationBatch(batchId)) || {}),
          batchId,
          jobKey: batchId,
        })),
      );
      const updates = [];
      const expiredIds = [];
      responses.forEach((response, index) => {
        if (response.status === "fulfilled") {
          const update = { ...response.value };
          const isRestoredJob =
            !knownJobs.has(update.batchId) && restoredBatchIdsRef.current.has(update.batchId);
          if (isRestoredJob) {
            restoredBatchIdsRef.current.delete(update.batchId);
            if (!["queued", "running"].includes(update.status)) update.suppressResult = true;
          }
          updates.push(update);
        } else if (response.reason?.status === 404) {
          expiredIds.push(idsToPoll[index]);
        }
      });
      const completedIds = new Set(
        updates
          .filter((job) => job.batchId && !["queued", "running"].includes(job.status))
          .map((job) => job.batchId),
      );
      if (completedIds.size) {
        setBatchIds((current) => current.filter((id) => !completedIds.has(id)));
      }
      if (updates.length) setJobs((current) => mergeJobs(current, updates));
      if (expiredIds.length) {
        setBatchIds((current) => current.filter((id) => !expiredIds.includes(id)));
        setJobs((current) => current.filter((job) => !expiredIds.includes(job.batchId)));
      }
    } finally {
      pollingRef.current = false;
    }
  }, [batchIds]);

  useEffect(() => {
    void refreshJobs();
    const interval = window.setInterval(
      () => {
        if (document.visibilityState !== "hidden") void refreshJobs();
      },
      activeJobs.length ? 1600 : 12000,
    );
    const onFocus = () => void refreshJobs();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [activeJobs.length, refreshJobs]);

  const previewBatch = useCallback(async ({ searchId, scope, decision }) => {
    setError("");
    setIsPreviewing(true);
    try {
      return await previewSecondConsultationBatch({ searchId, scope, decision });
    } catch (previewError) {
      setError(
        previewError.message || "Não foi possível calcular as guias pendentes da Segunda Consulta.",
      );
      return null;
    } finally {
      setIsPreviewing(false);
    }
  }, []);

  const startBatch = useCallback(
    async ({ searchId, scope, decision, expectedPendingGuideCount }) => {
      setError("");
      setIsStarting(true);
      try {
        const result = await startSecondConsultationBatch({
          searchId,
          scope,
          decision,
          expectedPendingGuideCount,
        });
        const jobKey = result.batchId || `empty-${Date.now()}`;
        setJobs((current) =>
          mergeJobs(current, [{ ...result, jobKey, temporary: !result.batchId }]),
        );
        if (result.batchId && ["queued", "running"].includes(result.status)) {
          setBatchIds((current) => [
            result.batchId,
            ...current.filter((id) => id !== result.batchId),
          ]);
        }
        return result;
      } catch (startError) {
        setError(startError.message || "Não foi possível iniciar o lote da Segunda Consulta.");
        return null;
      } finally {
        setIsStarting(false);
      }
    },
    [],
  );

  const clearCompletedJobs = useCallback(() => {
    const isActive = (job) => ["queued", "running"].includes(job.status);
    const completedBatchIds = new Set(
      jobsRef.current
        .filter((job) => !isActive(job))
        .map((job) => job.batchId)
        .filter(Boolean),
    );
    setJobs((current) => current.filter(isActive));
    if (completedBatchIds.size) {
      setBatchIds((current) => current.filter((id) => !completedBatchIds.has(id)));
    }
  }, []);

  const dismissJob = useCallback((jobKey) => {
    setJobs((current) => current.filter((job) => job.jobKey !== jobKey));
    setBatchIds((current) => current.filter((id) => id !== jobKey));
  }, []);

  return {
    jobs,
    activeJobs,
    isPreviewing,
    isStarting,
    error,
    previewBatch,
    startBatch,
    clearCompletedJobs,
    dismissJob,
  };
}
