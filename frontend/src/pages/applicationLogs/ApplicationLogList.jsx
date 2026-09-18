function ApplicationLogList({
  logs,
  expandedLogs,
  onToggle,
  renderDetails,
  formatTimestamp,
  categoryLabels,
}) {
  return (
    <div className="application-log-list">
      {logs.map((log, index) => {
        const key = `${log.timestamp}-${index}`;
        const expanded = expandedLogs.includes(key);
        return (
          <article
            className={`application-log application-log-${log.category}${expanded ? " is-expanded" : ""}`}
            key={key}
          >
            <button
              type="button"
              className="application-log-summary"
              onClick={() => onToggle(key)}
              aria-expanded={expanded}
            >
              <span className="application-log-summary-content">
                <span className="application-log-meta">
                  <span className="application-log-category">{categoryLabels[log.category]}</span>
                  <time>{formatTimestamp(log.timestamp)}</time>
                </span>
                <strong>{log.message}</strong>
                <span>Evento: {log.event}</span>
              </span>
              <span className="application-log-arrow" aria-hidden="true">
                ›
              </span>
            </button>
            {expanded && Object.keys(log.details).length > 0 && renderDetails(log.details)}
          </article>
        );
      })}
    </div>
  );
}
export default ApplicationLogList;
