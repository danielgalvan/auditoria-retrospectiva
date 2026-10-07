import { useMemo, useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

import { formatCurrency, isPositiveCurrency } from "../../../utils/currency";
import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountDiscountedItems.css";
import ItemDiscountHistory from "../actions/ItemDiscountHistory";
import { calculateQuantityTotals, formatAccountProviders } from "../shared/accountGuideConfig";
import BillingItemCheckCell from "../shared/BillingItemCheckCell";
import OccurrenceAlert from "../shared/OccurrenceAlert";
import { useBillingItemChecklistContext } from "../useBillingItemChecklistContext";

function AccountDiscountedItems({
  items = [],
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  isReadOnly = false,
}) {
  const [selectedItem, setSelectedItem] = useState(null);
  const [expandedAccounts, setExpandedAccounts] = useState([]);
  const {
    checkedByKey,
    toggleItem: onToggleItemCheck,
    isLoading: isChecklistLoading,
    error: checklistError,
    isUpdating: isChecklistUpdating,
  } = useBillingItemChecklistContext();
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

  function toggleAccount(number) {
    setSelectedItem(null);
    setExpandedAccounts((current) =>
      current.includes(number)
        ? current.filter((accountNumber) => accountNumber !== number)
        : [...current, number],
    );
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
                    {account.totals.authorized}
                  </span>
                </button>
                {isExpanded && (
                  <DiscountedItemsTable
                    account={account}
                    isReadOnly={isReadOnly}
                    isTotalDiscounted={isTotalDiscounted}
                    onDiscountItem={onDiscountItem}
                    onSelectOccurrenceItem={onSelectOccurrenceItem}
                    selectedItem={selectedItem}
                    setSelectedItem={setSelectedItem}
                    checkedByKey={checkedByKey}
                    onToggleItemCheck={onToggleItemCheck}
                    isChecklistLoading={isChecklistLoading}
                    checklistError={checklistError}
                    isChecklistUpdating={isChecklistUpdating}
                  />
                )}
              </article>
            );
          })
        ) : (
          <p className="honoraria-empty">Nenhum item glosado.</p>
        )}
      </div>
      <AccountFooter items={items} showValues={false} showQuantities />
    </section>
  );
}

function DiscountedItemsTable({
  account,
  isReadOnly,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  selectedItem,
  setSelectedItem,
  checkedByKey,
  onToggleItemCheck,
  isChecklistLoading,
  checklistError,
  isChecklistUpdating,
}) {
  return (
    <div className="account-guide-table-wrap discounted-items-table-wrap">
      <table className="account-guide-table discounted-items-table">
        <thead>
          <tr>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            <th>Guia</th>
            <th title="Indica itens com ocorrências" className="billing-item-occurrence-alert-cell">
              Alertas
            </th>
            <th>Origem</th>
            <th>Data/hora</th>
            <th>Tabela</th>
            <th>Código</th>
            <th>Descrição</th>
            <th>Qtd. cobrada</th>
            <th>Valor total</th>
            <th>Qtd. item glosa</th>
            <th>Valor glosa total</th>
            <th>Qtd. autorizada</th>
            <th>Valor final</th>
            {!isTotalDiscounted && <th>Ações</th>}
          </tr>
        </thead>
        <tbody>
          {account.items.map((item) => (
            <tr
              key={item.id}
              className={selectedItem === item.id ? "is-selected" : ""}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedItem(item.id);
                onSelectOccurrenceItem?.(item);
              }}
            >
              <BillingItemCheckCell
                item={item}
                checkedByKey={checkedByKey}
                onToggle={onToggleItemCheck}
                isLoading={isChecklistLoading}
                hasError={Boolean(checklistError)}
                isUpdating={isChecklistUpdating}
                isReadOnly={isReadOnly}
                isTotalDiscounted={isTotalDiscounted}
              />
              <td>{item.guideNumber || "—"}</td>
              <td className="billing-item-occurrence-alert-cell">
                <OccurrenceAlert count={item.occurrenceCount} />
              </td>
              <td>{item.originTab}</td>
              <td>{[item.date, item.startTime].filter(Boolean).join(" ") || "—"}</td>
              <td>{item.tableDescription || item.table || "—"}</td>
              <td>{item.number || "—"}</td>
              <td>{item.type || "—"}</td>
              <td>{item.billedQuantity}</td>
              <td>{formatCurrency(item.currentValue)}</td>
              <td>{item.discountedItemQuantity ?? 0}</td>
              <td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>
                {formatCurrency(item.auditedValue)}
              </td>
              <td>{item.finalQuantity}</td>
              <td className="final-value">{formatCurrency(item.finalValue)}</td>
              {!isTotalDiscounted && (
                <td>
                  <button
                    type="button"
                    className="item-discount-button"
                    disabled={isReadOnly}
                    title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDiscountItem(item);
                    }}
                  >
                    Alterar glosa
                  </button>
                  <button
                    type="button"
                    className="item-discount-button item-discount-revert-button"
                    disabled={isReadOnly}
                    title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDiscountItem({ ...item, revertDiscount: true });
                    }}
                  >
                    Reverter glosa
                  </button>
                  <ItemDiscountHistory item={item} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default AccountDiscountedItems;
