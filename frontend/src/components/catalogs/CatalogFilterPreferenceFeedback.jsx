export default function CatalogFilterPreferenceFeedback({
  className,
  loadError,
  saveError,
  isSaving,
  onRetryLoad,
  onRetrySave,
}) {
  return (
    <>
      {loadError && (
        <div className={`${className} is-error`} role="alert">
          <span>Não foi possível restaurar os filtros salvos: {loadError}</span>
          <button type="button" onClick={onRetryLoad}>
            Tentar restaurar
          </button>
        </div>
      )}

      {saveError && (
        <div className={`${className} is-error`} role="alert">
          <span>Não foi possível salvar os filtros: {saveError}</span>
          <button type="button" onClick={onRetrySave}>
            Tentar novamente
          </button>
        </div>
      )}

      {isSaving && (
        <div className={`${className} is-saving`} role="status">
          Salvando filtros…
        </div>
      )}
    </>
  );
}
