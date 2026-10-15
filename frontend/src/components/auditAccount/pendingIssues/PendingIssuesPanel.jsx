import "../shared/PendingAuditPanel.css";

function PendingIssuesPanel({ issues = [], isLoading = false, error = "", onSelectIssue }) {
  return (
    <aside className="pending-issues pending-issues--placeholder" aria-label="Pendências">
      <div className="pending-issues-box">
        <div className="pending-issues-header">
          <h2>
            Pendências <span className="registered-pending-issues-count">{issues.length}</span>
          </h2>
        </div>
        {isLoading && <p role="status">Carregando pendências...</p>}
        {error && (
          <p className="pending-issues-error" role="alert">
            {error}
          </p>
        )}
        {!isLoading && !error && issues.length > 0 && (
          <ul className="registered-pending-issues-list">
            {issues.map((issue) => (
              <li key={issue.id}>
                <i
                  className={`registered-pending-issue-dot${issue.resolved ? " is-resolved" : ""}`}
                  aria-label={issue.resolved ? "Resolvida" : "Pendente"}
                  title={issue.resolved ? "Resolvida" : "Pendente"}
                />
                <button type="button" onClick={() => onSelectIssue?.(issue)}>
                  {issue.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

export default PendingIssuesPanel;
