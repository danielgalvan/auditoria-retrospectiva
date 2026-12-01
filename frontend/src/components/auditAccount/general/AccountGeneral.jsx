import { useEffect, useMemo, useState } from "react";
import AccountFooter from "../footer/AccountFooter";
import "./AccountGeneral.css";
import AccountGuideTable from "./AccountGuideTable";
import BillingItemSelectAllCheckbox from "../selection/BillingItemSelectAllCheckbox";
import { formatAccountProviders } from "../shared/accountGuideConfig";
import {
  buildGuideDefinitions,
  calculateGuideQuantityTotals,
  getGuideStatusClass,
} from "./accountGuideCalculations";
import { useBillingItemChecklistContext } from "../checklist/useBillingItemChecklistContext";
import { useExpandedAccounts } from "../shared/useExpandedAccounts";
import { getPendingIssueItemKey } from "../pendingIssues/pendingIssueIdentity";

function AccountGeneral({
  auditNumber,
  items,
  selectableBulkItems = [],
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  pendingIssueTarget = null,
  onPendingIssueNavigationHandled,
  isReadOnly = false,
}) {
  const {
    checkedByKey,
    toggleItem: onToggleItemCheck,
    isLoading: isChecklistLoading,
    error: checklistError,
    isUpdating: isChecklistUpdating,
  } = useBillingItemChecklistContext();
  const [selectedItem, setSelectedItem] = useState(null);
  const accountDefinitions = useMemo(() => buildGuideDefinitions(items), [items]);
  const accounts = useMemo(
    () =>
      accountDefinitions.map((account) => ({
        ...account,
        items: account.items || [],
      })),
    [accountDefinitions],
  );
  const allAccountSelectableItems = useMemo(() => {
    const accountByItemId = new Map();
    accounts.forEach((account) => {
      account.items.forEach((item) => {
        if (item?.id && !accountByItemId.has(String(item.id))) {
          accountByItemId.set(String(item.id), account.number);
        }
      });
    });

    return selectableBulkItems.map((item) => ({
      ...item,
      accountNumber: accountByItemId.get(String(item.id)) ?? item.accountNumber,
    }));
  }, [accounts, selectableBulkItems]);
  const [expandedAccounts, toggleExpandedAccount] = useExpandedAccounts(accounts, auditNumber);
  const footerItems = useMemo(() => accounts.flatMap((account) => account.items), [accounts]);

  useEffect(() => {
    if (!pendingIssueTarget) return;

    const itemKey = getPendingIssueItemKey(pendingIssueTarget);
    if (!itemKey) return;
    const accountNumber = String(pendingIssueTarget.accountNumber || "");
    const rows = Array.from(document.querySelectorAll("[data-pending-issue-key]"));
    const targetRow = rows.find((row) => row.dataset.pendingIssueKey === itemKey);

    if (targetRow) {
      targetRow.click();
      targetRow.scrollIntoView?.({ behavior: "smooth", block: "center" });
      onPendingIssueNavigationHandled?.();
      return;
    }

    const accountHeader = Array.from(
      document.querySelectorAll("[data-pending-issue-account]"),
    ).find((button) => button.dataset.pendingIssueAccount === accountNumber);
    if (accountHeader && accountHeader.getAttribute("aria-expanded") !== "true") {
      accountHeader.click();
    }
  }, [expandedAccounts, onPendingIssueNavigationHandled, pendingIssueTarget]);

  function toggleAccount(number) {
    setSelectedItem(null);
    toggleExpandedAccount(number);
  }

  return (
    <section
      className="account-general"
      aria-label="Conta geral agrupada por conta"
      onClick={() => setSelectedItem(null)}
    >
      <div className="account-general-selection-bar">
        <label>
          <BillingItemSelectAllCheckbox
            items={allAccountSelectableItems}
            isReadOnly={isReadOnly}
            ariaLabel="Selecionar todos os itens de todas as contas"
          />
          <span>Selecionar todos os itens</span>
        </label>
      </div>
      <div className={`account-guides-list${expandedAccounts.length ? " has-expanded-guide" : ""}`}>
        {accounts.map((account) => {
          const isExpanded = expandedAccounts.includes(account.number);
          const totals = calculateGuideQuantityTotals(account.items);
          return (
            <article
              key={account.number}
              className={`account-guide${isExpanded ? " is-expanded" : ""}`}
            >
              <div className="account-guide-heading">
                <label className="account-guide-select-all">
                  <BillingItemSelectAllCheckbox
                    items={account.items}
                    accountNumber={account.number}
                    isReadOnly={isReadOnly}
                    ariaLabel={`Selecionar todos os itens da conta ${account.number}`}
                  />
                </label>
                <button
                  type="button"
                  className="account-guide-header"
                  data-pending-issue-account={account.number}
                  onClick={() => toggleAccount(account.number)}
                  aria-expanded={isExpanded}
                >
                  <span className="account-guide-title">
                    <span className="account-guide-arrow" aria-hidden="true">
                      ›
                    </span>
                    <strong>Conta {account.number}</strong>
                    {account.guideNumbers?.length > 0 && (
                      <span> — Guias: {account.guideNumbers.join(", ")}</span>
                    )}
                    {formatAccountProviders(account.providers) && (
                      <span> — Prestador: {formatAccountProviders(account.providers)}</span>
                    )}
                    {account.label && <> — {account.label}</>}
                    <span className={`guide-status ${getGuideStatusClass(account.status)}`}>
                      {account.status}
                    </span>
                  </span>
                  <span className="account-guide-values">
                    Qtd. cobrada: {totals.billed} | Qtd. glosada: {totals.discounted} | Qtd.
                    autorizada: {totals.authorized} | Qtd. pendente: {totals.pending}
                  </span>
                </button>
              </div>
              {isExpanded && (
                <AccountGuideTable
                  accountNumber={account.number}
                  items={account.items}
                  selectedItem={selectedItem}
                  onSelect={(itemId, item) => {
                    setSelectedItem(itemId);
                    onSelectOccurrenceItem?.(item);
                  }}
                  onOpenOccurrences={onOpenOccurrences}
                  isTotalDiscounted={isTotalDiscounted}
                  onDiscountItem={onDiscountItem}
                  isReadOnly={isReadOnly}
                  checkedByKey={checkedByKey}
                  onToggleItemCheck={onToggleItemCheck}
                  isChecklistLoading={isChecklistLoading}
                  checklistError={checklistError}
                  isChecklistUpdating={isChecklistUpdating}
                />
              )}
            </article>
          );
        })}
      </div>
      <AccountFooter items={footerItems} showValues={false} showQuantities />
    </section>
  );
}

export default AccountGeneral;
