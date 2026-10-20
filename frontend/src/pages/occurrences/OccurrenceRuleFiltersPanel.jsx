function OccurrenceRuleFiltersPanel({
  filters,
  loading,
  error,
  selectedSequence,
  onSelect,
  onRetry,
}) {
  return (
    <section className="occurrence-rules-panel" aria-labelledby="occurrence-filters-title">
      <header className="occurrence-rules-header">
        <h3 id="occurrence-filters-title">Filtros</h3>
        {!loading && !error && <span className="occurrence-rules-count">{filters.length}</span>}
      </header>

      {loading && (
        <p className="occurrences-catalog-empty" role="status">
          Carregando filtros...
        </p>
      )}
      {error && (
        <div className="occurrences-catalog-message is-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>
            Tentar novamente
          </button>
        </div>
      )}
      {!loading && !error && filters.length === 0 && (
        <p className="occurrences-catalog-empty">Nenhum filtro cadastrado.</p>
      )}
      {!loading && !error && filters.length > 0 && (
        <div className="occurrence-rules-table-wrap">
          <table className="occurrence-rules-table">
            <thead>
              <tr>
                <th scope="col">Situação</th>
                <th scope="col">Filtro</th>
                <th scope="col">Tipo</th>
              </tr>
            </thead>
            <tbody>
              {filters.map((filter) => (
                <tr
                  key={filter.sequence}
                  tabIndex={0}
                  aria-selected={selectedSequence === filter.sequence}
                  className={selectedSequence === filter.sequence ? "is-selected" : ""}
                  title="Selecione para consultar os itens do filtro"
                  onClick={() => onSelect(filter)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(filter);
                    }
                  }}
                >
                  <td>
                    <span
                      className={`occurrence-rule-status${filter.active ? " is-current" : " is-expired"}`}
                    >
                      {filter.active ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td>{filter.name || "—"}</td>
                  <td>{filter.type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default OccurrenceRuleFiltersPanel;
