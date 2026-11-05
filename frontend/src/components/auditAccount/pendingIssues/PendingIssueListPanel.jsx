function PendingIssueListPanel({ itemIssues, selectedIssue, formIssue, onSelect }) {
  return (
    <section className="pending-issue-manager-list-panel" aria-label="Lista de pendências">
      {itemIssues.length === 0 ? (
        <p className="pending-issue-manager-empty">Este item ainda não tem pendências.</p>
      ) : (
        <ul className="pending-issue-manager-list">
          {itemIssues.map((issue) => {
            const isSelected = String(issue.id) === String(selectedIssue?.id);
            return (
              <li key={issue.id}>
                <button
                  type="button"
                  className={`pending-issue-manager-row${isSelected ? " is-selected" : ""}`}
                  aria-pressed={isSelected}
                  aria-label={`${issue.resolved ? "Resolvida" : "Pendente"}: ${issue.title}`}
                  disabled={formIssue !== undefined}
                  onClick={() => onSelect(issue)}
                >
                  <span
                    className={`pending-issue-status-dot${issue.resolved ? " is-resolved" : ""}`}
                    aria-hidden="true"
                  />
                  <span className="pending-issue-manager-row-title">{issue.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default PendingIssueListPanel;
