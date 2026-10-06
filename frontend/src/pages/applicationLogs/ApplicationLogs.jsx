import ApplicationLogList from "./ApplicationLogList";
import ApplicationLogDetails from "./ApplicationLogDetails";
import {
  APPLICATION_LOG_CATEGORY_LABELS,
  formatApplicationLogTimestamp,
} from "./applicationLogsConfig";
import ApplicationLogsToolbar from "./ApplicationLogsToolbar";
import { useApplicationLogs } from "./useApplicationLogs";
import "./ApplicationLogs.css";

function ApplicationLogs() {
  const {
    filters,
    updateFilter,
    applyFilters,
    resetFilters,
    logs,
    total,
    pageOffset,
    pageSize,
    changePage,
    error,
    isLoading,
    expandedLogs,
    toggleLog,
  } = useApplicationLogs();
  const firstResult = total === 0 ? 0 : pageOffset + 1;
  const lastResult = Math.min(pageOffset + pageSize, total);

  return (
    <main className="application-logs">
      <header className="application-logs-header">
        <div>
          <h1>Logs</h1>
          <p>Eventos de acesso, alterações e operações registrados pela interface.</p>
        </div>
      </header>

      <section className="application-logs-card">
        <ApplicationLogsToolbar
          filters={filters}
          onFilterChange={updateFilter}
          onApply={applyFilters}
          onReset={resetFilters}
          isLoading={isLoading}
        />

        {error && (
          <div className="application-logs-feedback error" role="alert">
            <span aria-hidden="true">!</span>
            <div>
              <strong>Não foi possível carregar os logs</strong>
              <p>{error}</p>
            </div>
          </div>
        )}
        {!error && isLoading && (
          <div className="application-logs-feedback empty" role="status">
            Consultando eventos...
          </div>
        )}
        {!error && !isLoading && logs.length === 0 && (
          <div className="application-logs-feedback empty">
            <strong>Nenhum evento encontrado</strong>
            <p>Altere os filtros ou o período e consulte novamente.</p>
          </div>
        )}

        {!error && !isLoading && logs.length > 0 && (
          <>
            <ApplicationLogList
              logs={logs}
              expandedLogs={expandedLogs}
              formatTimestamp={formatApplicationLogTimestamp}
              categoryLabels={APPLICATION_LOG_CATEGORY_LABELS}
              renderDetails={(log) => <ApplicationLogDetails log={log} />}
              onToggle={toggleLog}
            />
            <footer className="application-logs-pagination">
              <span>
                Exibindo {firstResult}–{lastResult} de {total} eventos
              </span>
              <div>
                <button
                  type="button"
                  className="application-logs-button"
                  onClick={() => changePage(pageOffset - pageSize)}
                  disabled={pageOffset === 0 || isLoading}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="application-logs-button"
                  onClick={() => changePage(pageOffset + pageSize)}
                  disabled={lastResult >= total || isLoading}
                >
                  Próxima
                </button>
              </div>
            </footer>
          </>
        )}
      </section>
    </main>
  );
}

export default ApplicationLogs;
