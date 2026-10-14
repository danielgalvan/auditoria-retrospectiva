export function getPendingIssueItemKey(item, accountNumber = "") {
  if (!item) return "";
  const account = String(item.accountNumber || accountNumber || "");
  const procedureId = String(item.procedureAccountId || "");
  const materialId = String(item.materialAccountId || "");
  const sourceType = procedureId ? "P" : materialId ? "M" : "";
  const sourceId = procedureId || materialId;
  const participantId = procedureId ? String(item.procedureParticipantId || "") : "";
  if (!account || !sourceType || !sourceId) return "";
  return `${account}:${sourceType}:${sourceId}:${participantId}`;
}

export function getPendingIssueCounts(issues = []) {
  return issues.reduce((counts, issue) => {
    const key = getPendingIssueItemKey(issue);
    if (key) counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
}

export function getPendingIssuesForItem(issues, item, accountNumber) {
  const itemKey = getPendingIssueItemKey(item, accountNumber);
  return itemKey ? issues.filter((issue) => getPendingIssueItemKey(issue) === itemKey) : [];
}
