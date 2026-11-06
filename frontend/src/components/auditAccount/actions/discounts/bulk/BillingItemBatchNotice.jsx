import { Link } from "react-router-dom";

import { useBillingItemBatchJobs } from "../../../../../contexts/useBillingItemBatchJobs";
import "./BillingItemBatchNotice.css";

function operationLabel(job) {
  if (job.purpose === "total_gloss") return "Glosa de todos os itens";
  if (job.purpose === "total_undo_gloss") return "Reversão das glosas de todos os itens";
  return (
    {
      gloss: "Glosas dos itens",
      undo_gloss: "Reversão das glosas",
      release: "Liberação dos itens",
      undo_release: "Reversão das liberações",
    }[job.operation] || "Decisões dos itens"
  );
}

function formatElapsed(milliseconds) {
  if (!Number.isFinite(Number(milliseconds))) return "";
  const seconds = Math.round(Number(milliseconds) / 1000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} min ${String(seconds % 60).padStart(2, "0")} s`;
}

function BatchNotice({ job, dismissJob }) {
  const active = ["queued", "running"].includes(job.status);
  const total = Math.max(0, Number(job.total) || 0);
  const processed = Math.min(total, Math.max(0, Number(job.processed) || 0));
  const percentage = total ? Math.round((processed / total) * 100) : 0;
  const failures = Number(job.failureCount) || 0;
  const succeeded = Number(job.succeededCount) || 0;

  return (
    <section
      className={`billing-batch-notice${active ? " is-active" : " is-complete"}`}
      aria-label={`${operationLabel(job)} da análise ${job.auditNumber}`}
      role={active ? "status" : "region"}
      aria-live="polite"
    >
      <div className="billing-batch-notice-main">
        <div className="billing-batch-notice-copy">
          <strong>
            {active
              ? `${operationLabel(job)} em andamento — análise ${job.auditNumber}`
              : job.status === "completed"
                ? `${operationLabel(job)} concluída — análise ${job.auditNumber}`
                : `${operationLabel(job)} interrompida — análise ${job.auditNumber}`}
          </strong>
          <span>
            {active
              ? job.status === "queued"
                ? `Na fila · ${total} itens`
                : `${processed} de ${total} itens (${percentage}%) · ${failures} falhas`
              : `${succeeded} concluídos · ${failures} falhas${job.elapsedMs ? ` · ${formatElapsed(job.elapsedMs)}` : ""}`}
          </span>
        </div>
        <Link className="billing-batch-notice-link" to={`/audits/${job.auditNumber}/audit`}>
          {active ? "Abrir análise" : "Conferir análise"}
        </Link>
        {!active && (
          <button
            type="button"
            className="billing-batch-notice-dismiss"
            aria-label="Dispensar aviso do lote concluído"
            onClick={() => dismissJob(job.operationId)}
          >
            ×
          </button>
        )}
      </div>
      {active && (
        <progress
          className="billing-batch-notice-progress"
          max={Math.max(total, 1)}
          value={processed}
          aria-label={`${operationLabel(job)}: ${processed} de ${total} itens`}
        />
      )}
      {!active && (failures > 0 || job.error || job.failureSamples?.length > 0) && (
        <details className="billing-batch-notice-failures">
          <summary>Ver detalhes das falhas</summary>
          {job.error && <p>{job.error}</p>}
          <ul>
            {job.failureSamples.map((failure, index) => (
              <li key={`${failure.clientId}-${index}`}>
                {failure.clientId}: {failure.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function BillingItemBatchNotice() {
  const { jobs, activeAuditLock, dismissedIds, dismissJob } = useBillingItemBatchJobs();
  const activeJobs = jobs.filter((job) => ["queued", "running"].includes(job.status));
  const activeIds = new Set(activeJobs.map((job) => job.operationId));
  const notices = jobs
    .filter(
      (job) =>
        !activeIds.has(job.operationId) &&
        !dismissedIds.includes(job.operationId) &&
        ["completed", "failed"].includes(job.status),
    )
    .slice(0, 2);
  const otherUserLock =
    activeAuditLock && !activeIds.has(activeAuditLock.operationId)
      ? { ...activeAuditLock, status: "running" }
      : null;
  const displayedJobs = otherUserLock ? [...activeJobs, otherUserLock] : activeJobs;
  const visibleJobs = [...displayedJobs, ...notices];

  if (!visibleJobs.length) return null;

  return (
    <aside className="billing-batch-notice-stack" aria-label="Operações de itens">
      {visibleJobs.map((job) => (
        <BatchNotice key={job.operationId} job={job} dismissJob={dismissJob} />
      ))}
    </aside>
  );
}

export default BillingItemBatchNotice;
