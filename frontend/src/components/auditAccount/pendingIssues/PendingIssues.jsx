import "./PendingIssues.css";

function PendingIssues({ audit }) {
  const issues = audit?.pendingIssues ?? [];

  return (
    <aside className="pending-issues">
      <div className="pending-issues-box">
        <h2>⚠&ensp;Pendências ({issues.length})</h2>
        {issues.length > 0 && <ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
      </div>
    </aside>
  );
}

export default PendingIssues;
