import SecondConsultationBatchProgress from "./SecondConsultationBatchProgress";

export default function SecondConsultationSummary({
  searchId,
  guideCounts,
  onCompleted,
  onClearCompletedReady,
}) {
  return (
    <section className="second-consultation-summary" aria-label="Resumo das guias">
      <div
        className="second-consultation-summary-counts"
        role="group"
        aria-label="Resumo das guias"
        aria-live="polite"
      >
        <div className="second-consultation-summary-item">
          <span>Guias selecionadas para auditoria</span>
          <strong>{guideCounts.selected}</strong>
        </div>
        <div className="second-consultation-summary-item">
          <span>Guias não selecionadas para auditoria</span>
          <strong>{guideCounts.unselected}</strong>
        </div>
        <div className="second-consultation-summary-item is-total">
          <span>Total</span>
          <strong>{guideCounts.selected + guideCounts.unselected}</strong>
        </div>
        {guideCounts.unidentified > 0 && (
          <div className="second-consultation-summary-item">
            <span>Contas sem guia identificável</span>
            <strong>{guideCounts.unidentified}</strong>
          </div>
        )}
      </div>
      <SecondConsultationBatchProgress
        searchId={searchId}
        guideCounts={guideCounts}
        onCompleted={onCompleted}
        onClearCompletedReady={onClearCompletedReady}
      />
    </section>
  );
}
