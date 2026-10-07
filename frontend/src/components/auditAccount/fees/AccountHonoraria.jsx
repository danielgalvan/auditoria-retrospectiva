import { useEffect, useMemo, useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import { getAccountHonoraria } from "../../../services/accountHonorariaService";
import { isPositiveCurrency } from "../../../utils/currency";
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
import ItemDiscountHistory from "../actions/ItemDiscountHistory";
import { attachAccountProviders } from "../billingItemSelectors";
import { formatAccountProviders } from "../shared/accountGuideConfig";
import OccurrenceAlert from "../shared/OccurrenceAlert";

function AccountHonoraria({
  auditNumber,
  accountNumber,
  billingItems = [],
  transactionId,
  itemDiscounts,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  isReadOnly = false,
}) {
  const [items, setItems] = useState([]);
  const [expandedAccounts, setExpandedAccounts] = useState([]);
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

  function toggleAccount(number) {
    setSelectedItem(null);
    setExpandedAccounts((current) =>
      current.includes(number)
        ? current.filter((accountNumberValue) => accountNumberValue !== number)
        : [...current, number],
    );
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
                <HonorariaTable
                  accountNumber={account.number}
                  items={account.items}
                  selectedItem={selectedItem}
                  onSelect={setSelectedItem}
                  onSelectOccurrenceItem={onSelectOccurrenceItem}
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

function HonorariaTable({
  accountNumber,
  items,
  selectedItem,
  onSelect,
  onSelectOccurrenceItem,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
}) {
  return (
    <div className="account-guide-table-wrap">
      <table className="account-guide-table honoraria-table">
        <thead>
          <tr>
            <th>Guia</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Procedimento</th>
            <th>Descrição</th>
            <th>Prestador executor</th>
            <th>Grau participação</th>
            <th>Qtd. liberada</th>
            <th>Valor total</th>
            <th>Valor glosa total</th>
            <th>Valor final</th>
            {!isTotalDiscounted && <th>Ações</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const itemId = `${accountNumber}-${item.id}`;
            return (
              <tr
                key={item.id}
                className={selectedItem === itemId ? "is-selected" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(itemId);
                  onSelectOccurrenceItem?.(item);
                }}
              >
                <td>{item.guideNumber || "—"}</td>
                <td className="billing-item-occurrence-alert-cell">
                  <OccurrenceAlert count={item.occurrenceCount} />
                </td>
                <td>{item.procedureCode || "—"}</td>
                <td>{item.procedureDescription || "—"}</td>
                <td>{item.professionalName || "—"}</td>
                <td>{item.participationDegree || item.participationCode || "—"}</td>
                <td>{item.billedQuantity}</td>
                <td>{formatItemCurrency(item.currentValue)}</td>
                <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
                  {formatItemCurrency(item.auditedValue)}
                </td>
                <td className={isPositiveCurrency(item.finalValue) ? "final-value" : ""}>
                  {formatItemCurrency(item.finalValue)}
                </td>
                {!isTotalDiscounted && (
                  <td>
                    <button
                      type="button"
                      className="item-discount-button"
                      disabled={isReadOnly}
                      title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDiscountItem({ ...item, unitValue: item.currentValue });
                      }}
                    >
                      Glosar Item
                    </button>
                    <ItemDiscountHistory item={item} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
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

function formatItemCurrency(value) {
  return formatOptionalCurrency(value);
}

export default AccountHonoraria;
