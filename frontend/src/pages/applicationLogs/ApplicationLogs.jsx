import ApplicationLogList from "./ApplicationLogList";
import ApplicationLogDetails from "./ApplicationLogDetails";
import { APPLICATION_LOG_CATEGORY_LABELS, formatApplicationLogTimestamp } from "./applicationLogsConfig";
import ApplicationLogsToolbar from "./ApplicationLogsToolbar";
import { useApplicationLogs } from "./useApplicationLogs";
import "./ApplicationLogs.css";

function ApplicationLogs() {
  const {
    category,
    logs,
    error,
    expandedLogs,
    isClearing,
    setCategory,
    clearLogs,
    toggleLog,
  } = useApplicationLogs();

  return (
    <main className="application-logs">
      <header className="application-logs-header">
        <div>
          <h1>Logs da aplicação</h1>
          <p>Eventos técnicos sem exposição de dados sensíveis.</p>
        </div>
      </header>

      <section className="application-logs-card">
        <ApplicationLogsToolbar
          category={category}
          onCategoryChange={setCategory}
          onClear={clearLogs}
          isClearing={isClearing}
          hasLogs={logs.length > 0}
        />

        {error && (
          <div className="application-logs-feedback error" role="alert">
            <span aria-hidden="true">!</span>
            <div>
              <strong>Não foi possível carregar os logs</strong>
              <p>Verifique se o backend está em execução e tente novamente.</p>
            </div>
          </div>
        )}
        {!error && logs.length === 0 && (
          <div className="application-logs-feedback empty">
            <strong>Nenhum log encontrado</strong>
            <p>Não há eventos registrados para esta categoria.</p>
          </div>
        )}

        <ApplicationLogList
          logs={logs}
          expandedLogs={expandedLogs}
          formatTimestamp={formatApplicationLogTimestamp}
          categoryLabels={APPLICATION_LOG_CATEGORY_LABELS}
          renderDetails={(details) => <ApplicationLogDetails details={details} />}
          onToggle={toggleLog}
        />
      </section>
    </main>
  );
}

export default ApplicationLogs;
