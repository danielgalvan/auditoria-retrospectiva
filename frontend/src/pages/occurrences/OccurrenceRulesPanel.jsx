import { formatDate } from "./occurrenceDetailUtils";

function OccurrenceRulesPanel({ rules, loading, error, selectedSequence, onSelect, onRetry }) {
  return (
    <section className="occurrence-rules-panel" aria-labelledby="occurrence-rules-title">
      <header className="occurrence-rules-header">
        <h3 id="occurrence-rules-title">Regras</h3>
        {!loading && !error && <span className="occurrence-rules-count">{rules.length}</span>}
      </header>

      {loading && (
        <p className="occurrences-catalog-empty" role="status">
          Carregando regras...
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
      {!loading && !error && rules.length === 0 && (
        <p className="occurrences-catalog-empty">Nenhuma regra cadastrada.</p>
      )}
      {!loading && !error && rules.length > 0 && (
        <div className="occurrence-rules-table-wrap">
          <table className="occurrence-rules-table">
            <thead>
              <tr>
                <th scope="col">Situação</th>
                <th scope="col">Regra</th>
                <th scope="col">Início vigência</th>
                <th scope="col">Fim vigência</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule, index) => (
                <tr
                  key={rule.sequence || `${rule.name}-${rule.validFrom || "sem-inicio"}-${index}`}
                  tabIndex={0}
                  aria-selected={selectedSequence === rule.sequence}
                  className={selectedSequence === rule.sequence ? "is-selected" : ""}
                  title="Selecione para consultar os filtros da regra"
                  onClick={() => onSelect(rule)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(rule);
                    }
                  }}
                >
                  <td>
                    <span
                      className={`occurrence-rule-status${rule.current ? " is-current" : " is-expired"}`}
                    >
                      {rule.current ? "Vigente" : "Não vigente"}
                    </span>
                  </td>
                  <td>{rule.name || "—"}</td>
                  <td>{formatDate(rule.validFrom)}</td>
                  <td>{rule.validTo ? formatDate(rule.validTo) : "Sem fim"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default OccurrenceRulesPanel;
