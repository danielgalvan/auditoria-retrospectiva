function SecondConsultationDecisionCard({
  decision,
  setDecision,
  setDecisionDialog,
  complement,
  setComplement,
  decisionSaving,
  decisionLoadState,
  canEditDecision,
  handleSaveDecision,
}) {
  return (
    <section className="second-consultation-sheet__card" aria-labelledby="decision-title">
      <h2 id="decision-title">Decisão da auditoria</h2>
      <div
        className="second-consultation-sheet__decision-options"
        role="group"
        aria-label="Selecione uma decisão"
      >
        <button
          type="button"
          className={
            decision === "sem_acao"
              ? "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--no-action is-selected"
              : "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--no-action"
          }
          aria-pressed={decision === "sem_acao"}
          onClick={() => {
            setDecision("sem_acao");
            setDecisionDialog(null);
          }}
          disabled={!canEditDecision || decisionSaving}
        >
          <strong>Sem ação</strong>
        </button>
        <button
          type="button"
          className={
            decision === "glosar"
              ? "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--gloss is-selected"
              : "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--gloss"
          }
          aria-pressed={decision === "glosar"}
          onClick={() => {
            setDecision("glosar");
            setDecisionDialog(null);
          }}
          disabled={!canEditDecision || decisionSaving}
        >
          <strong>Glosar</strong>
        </button>
        <button
          type="button"
          className={
            decision === "liberar"
              ? "second-consultation-sheet__decision-choice is-selected"
              : "second-consultation-sheet__decision-choice"
          }
          aria-pressed={decision === "liberar"}
          onClick={() => {
            setDecision("liberar");
            setDecisionDialog(null);
          }}
          disabled={!canEditDecision || decisionSaving}
        >
          <strong>Liberar</strong>
        </button>
      </div>
      {decisionLoadState.status === "loading" && <p role="status">Carregando decisão salva...</p>}
      {decisionLoadState.status === "unavailable" && (
        <p className="second-consultation-sheet__decision-error" role="alert">
          Não foi possível identificar a guia para carregar a decisão.
        </p>
      )}
      {decisionLoadState.status === "error" && (
        <p className="second-consultation-sheet__decision-error" role="alert">
          {decisionLoadState.error}
        </p>
      )}
      <label
        className="second-consultation-sheet__complement-label"
        htmlFor="second-consultation-complement"
      >
        Complemento
      </label>
      <textarea
        id="second-consultation-complement"
        rows="2"
        value={complement}
        onChange={(event) => setComplement(event.target.value)}
        disabled={!canEditDecision || decisionSaving}
        maxLength={4000}
      />
      <div className="second-consultation-sheet__footer-actions">
        <button
          type="button"
          className="standard-action-button standard-action-button--primary"
          onClick={handleSaveDecision}
          disabled={!canEditDecision || decisionSaving}
        >
          {decisionSaving ? "Salvando..." : "Salvar e Sair"}
        </button>
      </div>
    </section>
  );
}

export default SecondConsultationDecisionCard;
