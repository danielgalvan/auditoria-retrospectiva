import { useEffect, useRef } from "react";

function useAuditAccountBatchCompletion({
  auditNumber,
  billingBatchJobs,
  discounts,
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
      if (job.status === "completed" && job.failureCount === 0) {
        if (job.purpose === "total_gloss") {
          discounts.applyTotalDiscount(job.displayDetails || {});
        }
        if (job.purpose === "total_undo_gloss") {
          discounts.revertTotalDiscount();
        }
      }
      refreshAudit();
    });
  }, [auditNumber, billingBatchJobs, discounts, refreshAudit]);
}

export default useAuditAccountBatchCompletion;
