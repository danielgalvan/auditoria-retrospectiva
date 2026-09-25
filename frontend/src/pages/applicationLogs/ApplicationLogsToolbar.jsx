import { APPLICATION_LOG_CATEGORIES } from "./applicationLogsConfig";

function ApplicationLogsToolbar({ category, onCategoryChange, onClear, isClearing, hasLogs }) {
  return (
    <div className="application-logs-toolbar">
      <div>
        <h2>Eventos registrados</h2>
        <p>Consulte erros e acompanhe os demais eventos da aplicação.</p>
      </div>
      <div className="application-logs-actions">
        <label className="application-logs-filter">
          <span>Categoria</span>
          <select value={category} onChange={(event) => onCategoryChange(event.target.value)}>
            {APPLICATION_LOG_CATEGORIES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="application-logs-clear"
          onClick={onClear}
          disabled={isClearing || !hasLogs}
        >
          {isClearing ? "Limpando..." : "Limpar logs"}
        </button>
      </div>
    </div>
  );
}

export default ApplicationLogsToolbar;
