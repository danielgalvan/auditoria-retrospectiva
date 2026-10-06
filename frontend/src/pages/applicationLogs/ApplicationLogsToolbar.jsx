import { APPLICATION_LOG_CATEGORIES, APPLICATION_LOG_OUTCOMES } from "./applicationLogsConfig";

function ApplicationLogsToolbar({ filters, onFilterChange, onApply, onReset, isLoading }) {
  const field = (name, label, inputProps = {}) => (
    <label className="application-logs-filter" key={name}>
      <span>{label}</span>
      <input
        value={filters[name]}
        onChange={(event) => onFilterChange(name, event.target.value)}
        {...inputProps}
      />
    </label>
  );

  return (
    <form className="application-logs-toolbar" onSubmit={onApply}>
      <div className="application-logs-toolbar-heading">
        <h2>Eventos registrados</h2>
        <p>Consulte eventos persistidos no Oracle para este ambiente e estabelecimento.</p>
      </div>

      <div className="application-logs-filters">
        {field("dateFrom", "Data inicial", { type: "date", required: true })}
        {field("dateTo", "Data final", { type: "date", required: true })}
        <label className="application-logs-filter">
          <span>Categoria</span>
          <select
            value={filters.category}
            onChange={(event) => onFilterChange("category", event.target.value)}
          >
            {APPLICATION_LOG_CATEGORIES.map(([value, label]) => (
              <option key={value || "all-categories"} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="application-logs-filter">
          <span>Resultado</span>
          <select
            value={filters.outcome}
            onChange={(event) => onFilterChange("outcome", event.target.value)}
          >
            {APPLICATION_LOG_OUTCOMES.map(([value, label]) => (
              <option key={value || "all-outcomes"} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {field("username", "Usuário", { autoComplete: "off", maxLength: 100 })}
        {field("profileCode", "Código do perfil", { type: "number", min: 1, step: 1 })}
        {field("action", "Ação", { maxLength: 60 })}
        {field("resourceType", "Tipo de recurso", { maxLength: 40 })}
        {field("resourceId", "Identificador do recurso", { maxLength: 128 })}
        {field("operationId", "ID da operação", { maxLength: 36 })}
        <div className="application-logs-filter-actions">
          <button type="submit" className="application-logs-button primary" disabled={isLoading}>
            {isLoading ? "Consultando..." : "Filtrar"}
          </button>
          <button
            type="button"
            className="application-logs-button"
            onClick={onReset}
            disabled={isLoading}
          >
            Limpar filtros
          </button>
        </div>
      </div>
    </form>
  );
}

export default ApplicationLogsToolbar;
