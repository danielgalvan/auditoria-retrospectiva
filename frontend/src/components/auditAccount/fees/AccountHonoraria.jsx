import { useEffect, useMemo, useState } from "react";

import { getAccountHonoraria } from "../../../services/audit/account/accountHonorariaService";
import { applyItemDiscounts } from "../../../utils/itemDiscounts";
import {
  formatOptionalCurrency,
  hasCompleteCurrencyValues,
  sumCurrencyField,
  unavailableCurrencyTotals,
} from "../../../utils/billingTotals";
import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountHonoraria.css";
import AccountHonorariaTable from "./AccountHonorariaTable";
import { attachAccountProviders } from "../checklist/billingItemSelectors";
import { formatAccountProviders } from "../shared/accountGuideConfig";
import { useExpandedAccounts } from "../shared/useExpandedAccounts";

function AccountHonoraria({
  auditNumber,
  accountNumber,
  billingItems = [],
  transactionId,
  itemDiscounts,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  isReadOnly = false,
}) {
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!auditNumber || !accountNumber || !transactionId)
      return () => {
        active = false;
      };

    getAccountHonoraria(auditNumber, accountNumber, transactionId)
      .then((response) => {
        if (active) {
          setItems(response.items || []);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Não foi possível carregar os honorários.");
      });
    return () => {
      active = false;
    };
  }, [accountNumber, auditNumber, transactionId]);

  const effectiveItems = useMemo(
    () => applyItemDiscounts(attachAccountProviders(billingItems, items), itemDiscounts),
    [billingItems, itemDiscounts, items],
  );

  const accounts = useMemo(() => {
    const grouped = new Map();
    effectiveItems.forEach((item) => {
      const number = item.accountNumber || accountNumber || "Não informada";
      if (!grouped.has(number)) {
        grouped.set(number, { number, items: [], guideNumbers: [], providers: [] });
      }
      const account = grouped.get(number);
      account.items.push(item);
      account.providers.push(...(item.providers || []));
      if (item.guideNumber && !account.guideNumbers.includes(item.guideNumber)) {
        account.guideNumbers.push(item.guideNumber);
      }
    });
    return [...grouped.values()];
  }, [accountNumber, effectiveItems]);
  const [expandedAccounts, toggleExpandedAccount] = useExpandedAccounts(accounts, auditNumber);

  function toggleAccount(number) {
    setSelectedItem(null);
    toggleExpandedAccount(number);
  }

  return (
    <section className="account-general account-honoraria" aria-label="Honorários da conta">
      {error && (
        <p className="honoraria-error" role="alert">
          {error}
        </p>
      )}
      <div className={`account-guides-list${expandedAccounts.length ? " has-expanded-guide" : ""}`}>
        {accounts.map((account) => {
          const totals = calculateTotals(account.items);
          const isExpanded = expandedAccounts.includes(account.number);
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
                  {account.guideNumbers.length > 0 && (
                    <span> — Guias: {account.guideNumbers.join(", ")}</span>
                  )}
                  {formatAccountProviders(account.providers) && (
                    <span> — Prestador: {formatAccountProviders(account.providers)}</span>
                  )}
                </span>
                <span className="account-guide-values">
                  Valor total: {totals.total} | Valor glosa total: {totals.discount} | Valor final
                  total: {totals.final}
                </span>
              </button>
              {isExpanded && (
                <AccountHonorariaTable
                  accountNumber={account.number}
                  items={account.items}
                  selectedItem={selectedItem}
                  onSelect={setSelectedItem}
                  onSelectOccurrenceItem={onSelectOccurrenceItem}
                  onOpenOccurrences={onOpenOccurrences}
                  isTotalDiscounted={isTotalDiscounted}
                  onDiscountItem={onDiscountItem}
                  isReadOnly={isReadOnly}
                />
              )}
            </article>
          );
        })}
        {!error && !accounts.length && (
          <p className="honoraria-empty">Nenhum honorário encontrado para esta conta.</p>
        )}
      </div>
      <AccountFooter items={effectiveItems} />
    </section>
  );
}

function calculateTotals(items) {
  if (!hasCompleteCurrencyValues(items, ["currentValue", "auditedValue", "finalValue"])) {
    return unavailableCurrencyTotals(["total", "discount", "final"]);
  }

  return {
    total: formatOptionalCurrency(sumCurrencyField(items, "currentValue")),
    discount: formatOptionalCurrency(sumCurrencyField(items, "auditedValue")),
    final: formatOptionalCurrency(sumCurrencyField(items, "finalValue")),
  };
}

export default AccountHonoraria;
