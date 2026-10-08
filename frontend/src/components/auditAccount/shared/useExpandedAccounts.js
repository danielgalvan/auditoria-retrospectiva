import { useState } from "react";

const EMPTY_ACCOUNTS = new Set();

export function useExpandedAccounts(accounts, scopeKey = "") {
  const normalizedScopeKey = String(scopeKey ?? "");
  const [collapseState, setCollapseState] = useState({
    scopeKey: normalizedScopeKey,
    collapsedAccounts: EMPTY_ACCOUNTS,
  });
  const collapsedAccounts =
    collapseState.scopeKey === normalizedScopeKey
      ? collapseState.collapsedAccounts
      : EMPTY_ACCOUNTS;
  const expandedAccounts = accounts
    .map((account) => account.number)
    .filter((number) => !collapsedAccounts.has(number));

  function toggleAccount(number) {
    setCollapseState((current) => {
      const currentCollapsedAccounts =
        current.scopeKey === normalizedScopeKey ? current.collapsedAccounts : EMPTY_ACCOUNTS;
      const nextCollapsedAccounts = new Set(currentCollapsedAccounts);
      if (nextCollapsedAccounts.has(number)) nextCollapsedAccounts.delete(number);
      else nextCollapsedAccounts.add(number);
      return { scopeKey: normalizedScopeKey, collapsedAccounts: nextCollapsedAccounts };
    });
  }

  return [expandedAccounts, toggleAccount];
}
