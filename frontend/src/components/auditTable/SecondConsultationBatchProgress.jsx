import useSecondConsultationBatch from "./useSecondConsultationBatch";
import "./SecondConsultationBatchProgress.css";

const ACTIONS = [
  { label: "Liberar não selecionadas", scope: "unselected", decision: "liberar" },
  { label: "Glosar não selecionadas", scope: "unselected", decision: "glosar" },
  { label: "Liberar não auditadas", scope: "selected", decision: "liberar" },
  { label: "Glosar não auditadas", scope: "selected", decision: "glosar" },
];

function actionDescription(job) {
  const decision = job.decision === "glosar" ? "Glosa" : "Liberação";
  const scope = job.scope === "unselected" ? "não selecionadas" : "não auditadas";
  return `${decision} das guias ${scope}`;
}

function analysisStatusLabel(status) {
  return (
    {
      queued: "Na fila",
      running: "Em andamento",
      completed: "Concluída",
      failed: "Com falha",
      skipped: "Ignorada: já finalizada no Tasy",
    }[status] || "Aguardando"
  );
}

function batchStatusLabel(status) {
  return (
    {
      running: "em andamento",
      partial: "concluída parcialmente, com falhas",
      failed: "concluída com falhas",
      completed: "concluída",
    }[status] || "concluída"
  );
}

function BatchResult({ job, onDismiss }) {
  const isActive = ["queued", "running"].includes(job.status);
  const totalAnalyses = Number(job.totalAnalyses) || 0;
  const finishedAnalyses = Number(job.finishedAnalysisCount ?? job.completedAnalyses) || 0;
  const progressValue = Math.min(finishedAnalyses, totalAnalyses);
  const percentage = totalAnalyses ? Math.round((progressValue / totalAnalyses) * 100) : 100;
  const totalGuides = Number(job.targetGuideCount) || 0;
  const attemptedGuides = Number(job.attemptedGuideCount) || 0;
  const guideFailures = Number(job.guideFailureCount) || 0;

  return (
    <article className={`second-consultation-batch-result${isActive ? " is-active" : ""}`}>
      <div className="second-consultation-batch-result-heading">
        <strong>
          {actionDescription(job)} {batchStatusLabel(job.status)}
        </strong>
        {!isActive && (
          <button
            type="button"
            className="second-consultation-batch-dismiss"
            aria-label={`Dispensar ${actionDescription(job)}`}
            onClick={() => onDismiss(job.jobKey)}
          >
            ×
          </button>
        )}
      </div>
      <p>
        {isActive
          ? `${finishedAnalyses} de ${totalAnalyses} análises processadas · ${attemptedGuides} de ${totalGuides} guias processadas · ${job.pendingGuideCount || 0} pendentes`
          : `${job.succeededCount || 0} análises concluídas · ${job.failedCount || 0} análises com falha · ${guideFailures} falhas em guias · ${job.skippedFinalizedCount || 0} já finalizadas`}
      </p>
      {isActive && (
        <progress
          max={Math.max(totalAnalyses, 1)}
          value={progressValue}
          aria-label={`${actionDescription(job)}: ${finishedAnalyses} de ${totalAnalyses} análises processadas`}
        />
      )}
      <details>
        <summary>{isActive ? "Ver andamento por análise" : "Ver resultado por análise"}</summary>
        <ul>
          {(job.results || []).map((result) => (
            <li key={result.analysisNumber}>
              <strong>Análise {result.analysisNumber}:</strong> {analysisStatusLabel(result.status)}
              {` · ${result.processedGuides || 0}/${result.targetGuideCount || 0} guias concluídas`}
              {result.reason && <p>{result.reason}</p>}
              {result.failures?.length > 0 && (
                <ul>
                  {result.failures.map((failure, index) => (
                    <li key={`${result.analysisNumber}-${failure.guideNumber}-${index}`}>
                      Guia {failure.guideNumber}: {failure.reason}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </details>
      <span className="second-consultation-batch-percent" aria-hidden="true">
        {isActive ? `${percentage}%` : ""}
      </span>
    </article>
  );
}

function SecondConsultationBatchProgress({ searchId, guideCounts, onCompleted }) {
  const { jobs, isStarting, error, startBatch, dismissJob } = useSecondConsultationBatch({
    onCompleted,
  });

  return (
    <section className="second-consultation-batch" aria-label="Ações em lote da Segunda Consulta">
      <div className="second-consultation-batch-actions">
        {ACTIONS.map((action) => {
          const availableCount =
            action.scope === "selected" ? guideCounts?.selected : guideCounts?.unselected;
          return (
            <button
              key={`${action.decision}-${action.scope}`}
              type="button"
              disabled={isStarting || !searchId || !availableCount}
              onClick={() => void startBatch({ ...action, searchId })}
            >
              {action.label}
            </button>
          );
        })}
        {isStarting && <span role="status">Iniciando lote…</span>}
      </div>
      {error && (
        <p className="second-consultation-batch-error" role="alert">
          {error}
        </p>
      )}
      {jobs.map((job) => (
        <BatchResult key={job.jobKey} job={job} onDismiss={dismissJob} />
      ))}
    </section>
  );
}

export default SecondConsultationBatchProgress;
