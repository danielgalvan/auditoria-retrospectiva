import { useEffect, useState } from "react";

import AppDialog from "../dialog/AppDialog";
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

function formatCount(value) {
  return Number(value || 0).toLocaleString("pt-BR");
}

function BatchConfirmationDialog({ confirmation, isStarting, onCancel, onConfirm }) {
  const { action, preview } = confirmation;
  const pendingGuideCount = Number(preview.pendingGuideCount) || 0;
  const pendingAnalysisCount = Number(preview.pendingAnalysisCount) || 0;
  const excludedAnalysisCount = Number(preview.excludedAnalysisCount) || 0;
  const decisionLabel = action.decision === "glosar" ? "glosa" : "liberação";
  const guideLabel = pendingGuideCount === 1 ? "guia pendente" : "guias pendentes";
  const analysisLabel = pendingAnalysisCount === 1 ? "análise" : "análises";

  return (
    <AppDialog
      title="Confirmar decisão em lote"
      className="second-consultation-batch-confirmation"
      onClose={isStarting ? undefined : onCancel}
      footer={
        <>
          <button
            type="button"
            className="second-consultation-batch-cancel"
            onClick={onCancel}
            disabled={isStarting}
          >
            Cancelar
          </button>
          <button type="button" onClick={onConfirm} disabled={isStarting || !pendingGuideCount}>
            {isStarting
              ? "Iniciando…"
              : `Confirmar ${decisionLabel} (${formatCount(pendingGuideCount)} guias)`}
          </button>
        </>
      }
    >
      {pendingGuideCount ? (
        <>
          <p>
            A ação <strong>“{action.label}”</strong> processará{" "}
            <strong>
              {formatCount(pendingGuideCount)} {guideLabel}
            </strong>{" "}
            em{" "}
            <strong>
              {formatCount(pendingAnalysisCount)} {analysisLabel}
            </strong>
            .
          </p>
          {excludedAnalysisCount > 0 && (
            <p>
              {excludedAnalysisCount === 1
                ? "1 análise não será processada porque já foi finalizada ou não está disponível para este auditor."
                : `${formatCount(excludedAnalysisCount)} análises não serão processadas porque já foram finalizadas ou não estão disponíveis para este auditor.`}
            </p>
          )}
          <p className="second-consultation-batch-confirmation-note">
            Se alguma guia falhar, o grupo daquela análise não será finalizado. As demais análises
            continuarão sendo processadas.
          </p>
        </>
      ) : (
        <p role="status">
          Nenhuma guia pendente foi encontrada para esta ação. Nenhum item será alterado.
        </p>
      )}
    </AppDialog>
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
      <details open={!isActive}>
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

function SecondConsultationBatchProgress({
  searchId,
  guideCounts,
  onCompleted,
  onClearCompletedReady,
}) {
  const [confirmation, setConfirmation] = useState(null);
  const {
    jobs,
    isPreviewing,
    isStarting,
    error,
    previewBatch,
    startBatch,
    clearCompletedJobs,
    dismissJob,
  } = useSecondConsultationBatch({ onCompleted });

  useEffect(() => {
    if (!onClearCompletedReady) return undefined;
    onClearCompletedReady(clearCompletedJobs);
    return () => onClearCompletedReady(null);
  }, [clearCompletedJobs, onClearCompletedReady]);

  async function requestConfirmation(action) {
    clearCompletedJobs?.();
    const preview = await previewBatch({ searchId, ...action });
    if (preview) setConfirmation({ action, preview, searchId });
  }

  async function confirmBatch() {
    if (!confirmation) return;
    const result = await startBatch({
      searchId: confirmation.searchId,
      ...confirmation.action,
      expectedPendingGuideCount: Number(confirmation.preview.pendingGuideCount) || 0,
    });
    setConfirmation(null);
    return result;
  }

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
              disabled={isPreviewing || isStarting || !searchId || !availableCount}
              onClick={() => void requestConfirmation(action)}
            >
              {action.label}
            </button>
          );
        })}
        {isPreviewing && <span role="status">Consultando guias pendentes…</span>}
        {isStarting && <span role="status">Iniciando lote…</span>}
      </div>
      {error && (
        <p className="second-consultation-batch-error" role="alert">
          {error}
        </p>
      )}
      {jobs
        .filter((job) => !job.suppressResult)
        .map((job) => (
          <BatchResult key={job.jobKey} job={job} onDismiss={dismissJob} />
        ))}
      {confirmation && (
        <BatchConfirmationDialog
          confirmation={confirmation}
          isStarting={isStarting}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => void confirmBatch()}
        />
      )}
    </section>
  );
}

export default SecondConsultationBatchProgress;
