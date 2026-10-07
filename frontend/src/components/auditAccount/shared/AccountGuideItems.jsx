import { useEffect, useMemo, useRef, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountGuideItems.css";
import { calculateQuantityTotals, formatAccountProviders } from "./accountGuideConfig";
import ItemDiscountActions from "../actions/ItemDiscountActions";
import BillingItemCheckCell from "./BillingItemCheckCell";
import { useBillingItemChecklistContext } from "../useBillingItemChecklistContext";

function AccountGuideItems({
  audit,
  items = [],
  title,
  details,
  columns,
  tableClassName = "",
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

  const accounts = useMemo(() => {
    const accountNumbers = [...new Set(items.map((item) => item.accountNumber || "Não informada"))];
    return accountNumbers.map((number) => {
      const accountItems = items.filter(
        (item) => (item.accountNumber || "Não informada") === number,
      );
      const statuses = [...new Set(accountItems.map((item) => item.guideStatus).filter(Boolean))];
      return {
        number,
        guideNumbers: [...new Set(accountItems.map((item) => item.guideNumber).filter(Boolean))],
        providers: accountItems.flatMap((item) => item.providers || []),
        status: statuses.length === 1 ? statuses[0] : statuses.length > 1 ? "Status variável" : "",
        items: accountItems,
        totals: calculateQuantityTotals(accountItems),
      };
    });
  }, [items]);

  useEffect(() => {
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
    window.addEventListener("resize", updateAvailableHeight);
    window.addEventListener("scroll", updateAvailableHeight, true);

    return () => {
      window.removeEventListener("resize", updateAvailableHeight);
      window.removeEventListener("scroll", updateAvailableHeight, true);
    };
  }, []);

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
      ref={containerRef}
      className="account-general account-item-list"
      aria-label={title}
      onClick={() => setSelectedItem(null)}
    >
      <div className={`account-guides-list${expandedAccounts.length ? " has-expanded-guide" : ""}`}>
        {accounts.map((account) => {
          const expanded = expandedAccounts.includes(account.number);
          return (
            <article
              key={account.number}
              className={`account-guide${expanded ? " is-expanded" : ""}`}
            >
              <button
                type="button"
                className="account-guide-header"
                onClick={() => toggleAccount(account.number)}
                aria-expanded={expanded}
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
                  {account.status && (
                    <span className={`guide-status ${getGuideStatusClass(account.status)}`}>
                      {account.status}
                    </span>
                  )}
                </span>
                <span className="account-guide-values">
                  Qtd. cobrada: {account.totals.billed} | Qtd. glosada: {account.totals.discounted}{" "}
                  | Qtd. autorizada: {account.totals.authorized}
                </span>
                {expanded && <GuideDetails audit={audit} account={account} details={details} />}
              </button>
              {expanded && (
                <ItemsTable
                  account={account}
                  columns={columns}
                  tableClassName={tableClassName}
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
      <AccountFooter
        items={accounts.flatMap((account) => account.items)}
        showValues={false}
        showQuantities
      />
    </section>
  );
}

function GuideDetails({ audit, account, details }) {
  return (
    <span className="procedure-guide-details">
      {details.map((detail) => (
        <span className="procedure-detail" key={detail.label}>
          <span>{detail.label}</span>
          <strong>{detail.value(audit, account) || "—"}</strong>
        </span>
      ))}
    </span>
  );
}

function ItemsTable({
  account,
  columns,
  tableClassName,
  selectedItem,
  onSelect,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
  checkedByKey,
  onToggleItemCheck,
  isChecklistLoading,
  checklistError,
  isChecklistUpdating,
}) {
  return (
    <div className="account-guide-table-wrap account-item-table-scroll">
      <table className={`account-guide-table procedure-table ${tableClassName}`}>
        <thead>
          <tr>
            <th title="Marque os itens que já foram conferidos">Conferido</th>
            {columns.map((column) => (
              <th key={column.label} title={column.title}>
                {column.label}
              </th>
            ))}
            {!isTotalDiscounted && <th>Ações</th>}
          </tr>
        </thead>
        <tbody>
          {account.items.map((item) => {
            const itemId = `${account.number}-${item.id || item.number}`;
            return (
              <tr
                key={item.id || item.number}
                className={selectedItem === itemId ? "is-selected" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(itemId, item);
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
                {columns.map((column) => (
                  <td key={column.label} className={column.className?.(item) || ""}>
                    {column.value(item)}
                  </td>
                ))}
                {!isTotalDiscounted && (
                  <td>
                    <ItemDiscountActions
                      item={item}
                      onDiscountItem={onDiscountItem}
                      isReadOnly={isReadOnly}
                    />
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

function getGuideStatusClass(status) {
  const normalizedStatus = String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalizedStatus.startsWith("analise concluida") || normalizedStatus.startsWith("autoriz"))
    return "authorized";
  if (normalizedStatus.startsWith("pendente") || normalizedStatus.startsWith("em analis"))
    return "in-analysis";
  if (normalizedStatus.startsWith("impede") || normalizedStatus.startsWith("negad"))
    return "denied";
  return "unknown";
}

export default AccountGuideItems;
