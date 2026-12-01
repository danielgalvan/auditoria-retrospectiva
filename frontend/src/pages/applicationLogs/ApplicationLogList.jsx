import { APPLICATION_LOG_OUTCOME_LABELS } from "./applicationLogsConfig";
import { displayValue } from "../../utils/displayValue";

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
      {logs.map((log) => {
        const key = String(log.sequence);
        const expanded = expandedLogs.includes(key);
        const username = displayValue(log.username);
        const resource = [log.resourceType, log.resourceId].filter(Boolean).join(" · ");
        return (
          <article
            className={`application-log application-log-${String(log.category).toLowerCase()}${expanded ? " is-expanded" : ""}`}
            key={key}
          >
            <button
              type="button"
              className="application-log-summary"
              onClick={() => onToggle(key)}
              aria-expanded={expanded}
              aria-label={`${log.action} — ${username}`}
            >
              <span className="application-log-summary-content">
                <span className="application-log-meta">
                  <span className="application-log-category">{categoryLabels[log.category]}</span>
                  <span
                    className={`application-log-outcome outcome-${String(log.outcome).toLowerCase()}`}
                  >
                    {APPLICATION_LOG_OUTCOME_LABELS[log.outcome] || log.outcome}
                  </span>
                  <time>{formatTimestamp(log.occurredAt)}</time>
                </span>
                <strong>{log.action}</strong>
                <span>
                  {username}
                  {resource ? ` · ${resource}` : ""}
                </span>
                {log.errorSummary && (
                  <span className="application-log-error-summary">{log.errorSummary}</span>
                )}
              </span>
              <span className="application-log-arrow" aria-hidden="true">
                ›
              </span>
            </button>
            {expanded && renderDetails(log)}
          </article>
        );
      })}
    </div>
  );
}

export default ApplicationLogList;
