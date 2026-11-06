import { useEffect, useRef } from "react";

function useAuditAccountBatchCompletion({
  auditNumber,
  billingBatchJobs,
  refreshAudit,
}) {
  const handledBatchResults = useRef(new Set());

  useEffect(() => {
    const completedJobs = billingBatchJobs.filter(
      (job) =>
        Number(job.auditNumber) === Number(auditNumber) &&
        ["completed", "failed"].includes(job.status) &&
        !handledBatchResults.current.has(job.operationId),
    );
    completedJobs.forEach((job) => {
      handledBatchResults.current.add(job.operationId);
      refreshAudit();
    });
  }, [auditNumber, billingBatchJobs, refreshAudit]);
}

export default useAuditAccountBatchCompletion;
