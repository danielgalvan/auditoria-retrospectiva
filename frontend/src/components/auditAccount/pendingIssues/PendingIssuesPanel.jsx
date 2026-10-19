import { useState } from "react";

import "../shared/PendingAuditPanel.css";
import { getPendingIssueItemKey } from "./pendingIssueIdentity";

function PendingIssuesPanel({
  issues = [],
  items = [],
  isLoading = false,
  error = "",
  onSelectIssue,
}) {
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const itemByKey = new Map(
    items.map((item) => [getPendingIssueItemKey(item, item.accountNumber), item]),
  );
  const issueGroups = groupIssuesByItem(issues, itemByKey);

  function toggleGroup(groupKey) {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }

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
          <div className="registered-pending-issue-groups">
            {issueGroups.map((group, index) => {
              const isCollapsed = collapsedGroups.has(group.key);
              const contentId = `registered-pending-issue-group-${index}`;

              return (
                <section className="registered-pending-issue-group" key={group.key}>
                  <button
                    type="button"
                    className="registered-pending-issue-group-toggle"
                    aria-expanded={!isCollapsed}
                    aria-controls={contentId}
                    onClick={() => toggleGroup(group.key)}
                  >
                    <span className="registered-pending-issue-group-label">
                      <strong>{group.label}</strong>
                      {group.item?.accountNumber && (
                        <span className="registered-pending-issue-account">
                          Conta {group.item.accountNumber}
                        </span>
                      )}
                    </span>
                    <span
                      className="registered-pending-issue-group-count"
                      aria-label={`${group.issues.length} ${group.issues.length === 1 ? "pendência" : "pendências"}`}
                    >
                      {group.issues.length}
                    </span>
                    <span className="registered-pending-issue-group-arrow" aria-hidden="true">
                      ›
                    </span>
                  </button>
                  <ul
                    id={contentId}
                    className="registered-pending-issues-list"
                    hidden={isCollapsed}
                  >
                    {group.issues.map((issue) => (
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
                </section>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}

function groupIssuesByItem(issues, itemByKey) {
  const groups = new Map();

  issues.forEach((issue) => {
    const itemKey = getPendingIssueItemKey(issue);
    const key = itemKey || `unmatched:${issue.id}`;
    const item = itemByKey.get(itemKey);
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        item,
        label: getPendingIssueItemLabel(item, issue),
        issues: [],
      });
    }
    groups.get(key).issues.push(issue);
  });

  return [...groups.values()];
}

function getPendingIssueItemLabel(item, issue) {
  if (!item) return `Item não identificado · Conta ${issue.accountNumber || "—"}`;
  const itemCode = String(item.number || "").trim();
  const itemDescription = String(item.type || item.procedureDescription || "").trim();
  const itemName = [itemCode, itemDescription].filter(Boolean).join(" — ");
  return itemName || `Item da conta ${item.accountNumber || issue.accountNumber || "—"}`;
}

export default PendingIssuesPanel;
