import { useMemo, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountDiscountedItems.css";
import DiscountedItemsTable from "./DiscountedItemsTable";
import { calculateQuantityTotals, formatAccountProviders } from "../shared/accountGuideConfig";
import { useExpandedAccounts } from "../shared/useExpandedAccounts";
import AuditAccountEmptyState from "../shared/AuditAccountEmptyState";

function AccountDiscountedItems({
  auditNumber,
  items = [],
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  isReadOnly = false,
}) {
  const [selectedItem, setSelectedItem] = useState(null);
  const accounts = useMemo(() => {
    const groupedAccounts = new Map();
    items.forEach((item) => {
      const accountNumber = String(item.accountNumber || "Não informada");
      if (!groupedAccounts.has(accountNumber)) groupedAccounts.set(accountNumber, []);
      groupedAccounts.get(accountNumber).push(item);
    });

    return [...groupedAccounts.entries()].map(([number, accountItems]) => ({
      number,
      items: accountItems,
      guideNumbers: [...new Set(accountItems.map((item) => item.guideNumber).filter(Boolean))],
      providers: accountItems.flatMap((item) => item.providers || []),
      totals: calculateQuantityTotals(accountItems),
    }));
  }, [items]);
  const [expandedAccounts, toggleExpandedAccount] = useExpandedAccounts(accounts, auditNumber);

  function toggleAccount(number) {
    setSelectedItem(null);
    toggleExpandedAccount(number);
  }

  return (
    <section
      className="account-general discounted-items"
      aria-label="Itens glosados"
      onClick={() => setSelectedItem(null)}
    >
      <div className={`account-guides-list${expandedAccounts.length ? " has-expanded-guide" : ""}`}>
        {accounts.length ? (
          accounts.map((account) => {
            const isExpanded = expandedAccounts.includes(account.number);
            return (
              <article
                key={account.number}
                className={`account-guide${isExpanded ? " is-expanded" : ""}`}
              >
                <button
                  type="button"
                  className="account-guide-header"
                  aria-expanded={isExpanded}
                  onClick={() => toggleAccount(account.number)}
                >
                  <span className="account-guide-title">
                    <span className="account-guide-arrow" aria-hidden="true">
                      ›
                    </span>
                    <strong>Conta {account.number}</strong>
                    {account.guideNumbers.length > 0 && (
                      <span> — Guias: {account.guideNumbers.join(", ")}</span>
                    )}
                    {formatAccountProviders(account.providers) && (
                      <span> — Prestador: {formatAccountProviders(account.providers)}</span>
                    )}
                  </span>
                  <span className="account-guide-values">
                    {account.items.length} itens glosados | Qtd. cobrada: {account.totals.billed} |
                    Qtd. glosada: {account.totals.discounted} | Qtd. autorizada:{" "}
                    {account.totals.authorized} | Qtd. pendente: {account.totals.pending}
                  </span>
                </button>
                {isExpanded && (
                  <DiscountedItemsTable
                    account={account}
                    isReadOnly={isReadOnly}
                    isTotalDiscounted={isTotalDiscounted}
                    onDiscountItem={onDiscountItem}
                    onSelectOccurrenceItem={onSelectOccurrenceItem}
                    onOpenOccurrences={onOpenOccurrences}
                    selectedItem={selectedItem}
                    setSelectedItem={setSelectedItem}
                  />
                )}
              </article>
            );
          })
        ) : (
          <AuditAccountEmptyState label="Itens glosados da análise">
            Nenhum item glosado encontrado para esta análise.
          </AuditAccountEmptyState>
        )}
      </div>
      <AccountFooter items={items} showValues={false} showQuantities />
    </section>
  );
}

export default AccountDiscountedItems;
