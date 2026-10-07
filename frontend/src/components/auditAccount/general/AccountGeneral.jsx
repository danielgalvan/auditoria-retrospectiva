import { useLayoutEffect, useMemo, useRef, useState } from "react";
import AccountFooter from "../footer/AccountFooter";
import "./AccountGeneral.css";
import AccountGuideTable from "./AccountGuideTable";
import { formatAccountProviders } from "../shared/accountGuideConfig";
import {
  buildGuideDefinitions,
  calculateGuideQuantityTotals,
  getGuideStatusClass,
} from "./accountGuideCalculations";
import { useBillingItemChecklistContext } from "../useBillingItemChecklistContext";

function AccountGeneral({
  items,
  isDetailsExpanded,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  isReadOnly = false,
}) {
  const {
    checkedByKey,
    toggleItem: onToggleItemCheck,
    isLoading: isChecklistLoading,
    error: checklistError,
    isUpdating: isChecklistUpdating,
  } = useBillingItemChecklistContext();
  const [expandedAccounts, setExpandedAccounts] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const containerRef = useRef(null);
  const accountDefinitions = useMemo(() => buildGuideDefinitions(items), [items]);
  const accounts = useMemo(
    () =>
      accountDefinitions.map((account) => ({
        ...account,
        items: account.items || [],
      })),
    [accountDefinitions],
  );
  const footerItems = useMemo(() => accounts.flatMap((account) => account.items), [accounts]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const updateAvailableHeight = () => {
      const { top } = container.getBoundingClientRect();
      const footer = container.querySelector(".account-footer");
      const footerTop = footer?.getBoundingClientRect().top ?? window.innerHeight - 90;
      const availableHeight = Math.max(160, footerTop - top - 8);
      container.style.setProperty("--account-guide-list-max-height", `${availableHeight}px`);
    };

    updateAvailableHeight();
    const resizeObserver = new ResizeObserver(updateAvailableHeight);
    resizeObserver.observe(container);
    const parent = container.parentElement;
    if (parent) resizeObserver.observe(parent);
    window.addEventListener("resize", updateAvailableHeight);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateAvailableHeight);
    };
  }, [expandedAccounts.length, accounts.length, isDetailsExpanded]);

  function toggleAccount(number) {
    setSelectedItem(null);
    setExpandedAccounts((current) =>
      current.includes(number)
        ? current.filter((guideNumber) => guideNumber !== number)
        : [...current, number],
    );
  }

  return (
    <section
      ref={containerRef}
      className="account-general"
      aria-label="Conta geral agrupada por conta"
      onClick={() => setSelectedItem(null)}
    >
      <div className={`account-guides-list${expandedAccounts.length ? " has-expanded-guide" : ""}`}>
        {accounts.map((account) => {
          const isExpanded = expandedAccounts.includes(account.number);
          const totals = calculateGuideQuantityTotals(account.items);
          return (
            <article
              key={account.number}
              className={`account-guide${isExpanded ? " is-expanded" : ""}`}
            >
              <button
                type="button"
                className="account-guide-header"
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
                  autorizada: {totals.authorized}
                </span>
              </button>
              {isExpanded && (
                <AccountGuideTable
                  accountNumber={account.number}
                  items={account.items}
                  selectedItem={selectedItem}
                  onSelect={(itemId, item) => {
                    setSelectedItem(itemId);
                    onSelectOccurrenceItem?.(item);
                  }}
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
