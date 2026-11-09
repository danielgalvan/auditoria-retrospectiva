import { useEffect, useMemo, useState } from "react";

import { getAccountHonoraria } from "../../../services/audit/account/accountHonorariaService";
import { applyItemDiscounts } from "../../../utils/itemDiscounts";
import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountHonoraria.css";
import AccountHonorariaTable from "./AccountHonorariaTable";
import {
  attachAccountProviders,
  sortItemsByBillingAccountOrder,
} from "../checklist/billingItemSelectors";
import { calculateQuantityTotals, formatAccountProviders } from "../shared/accountGuideConfig";
import { useExpandedAccounts } from "../shared/useExpandedAccounts";
import AuditAccountEmptyState from "../shared/AuditAccountEmptyState";

const EMPTY_ITEMS = [];

function AccountHonoraria({
  auditNumber,
  billingItems = [],
  billingGeneralItems = [],
  transactionId,
  itemDiscounts,
  isTotalDiscounted,
  onDiscountItem,
  onRefreshAudit,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  isReadOnly = false,
}) {
  const requestKey = auditNumber && transactionId ? `${auditNumber}:${transactionId}` : "";
  const [requestState, setRequestState] = useState({ key: "", items: [], error: "" });
  const [selectedItem, setSelectedItem] = useState(null);
  const hasCurrentResult = requestState.key === requestKey;
  const items = hasCurrentResult ? requestState.items : EMPTY_ITEMS;
  const error = hasCurrentResult ? requestState.error : "";
  const isLoading = Boolean(requestKey) && !hasCurrentResult;

  useEffect(() => {
    let active = true;
    if (!requestKey) {
      return () => {
        active = false;
      };
    }

    getAccountHonoraria(auditNumber, transactionId)
      .then((response) => {
        if (active) {
          setRequestState({ key: requestKey, items: response.items || [], error: "" });
        }
      })
      .catch((requestError) => {
        if (active) {
          setRequestState({
            key: requestKey,
            items: [],
            error: requestError.message || "Não foi possível carregar os honorários.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [auditNumber, requestKey, transactionId]);

  const generalItemsByProcedure = useMemo(() => {
    const byProcedure = new Map();
    billingGeneralItems.forEach((item) => {
      const procedureId = String(item.procedureAccountId || "").trim();
      const current = byProcedure.get(procedureId);
      if (
        procedureId &&
        (!current || (current.procedureParticipantId && !item.procedureParticipantId))
      ) {
        byProcedure.set(procedureId, item);
      }
    });
    return byProcedure;
  }, [billingGeneralItems]);
  const effectiveItems = useMemo(() => {
    const enrichedItems = items.map((item) => {
      const source = generalItemsByProcedure.get(String(item.procedureAccountId || "").trim());
      return {
        ...item,
        date: item.date || source?.date || "",
        startTime: item.startTime || source?.startTime || "",
        startDateTime:
          item.startDateTime ||
          source?.startDateTime ||
          [source?.date, source?.startTime].filter(Boolean).join(" "),
        procedureStartDateTime: item.procedureStartDateTime || source?.procedureStartDateTime || "",
        procedureEndDateTime: item.procedureEndDateTime || source?.procedureEndDateTime || "",
      };
    });
    const discountedItems = applyItemDiscounts(
      attachAccountProviders(billingItems, enrichedItems),
      itemDiscounts,
    );
    return discountedItems.map((item) => {
      const billed = Number(item.billedQuantity) || 0;
      const discounted = Number(item.discountedItemQuantity) || 0;
      const authorized = Number(item.finalQuantity) || 0;
      const pending = Math.max(0, billed - discounted - authorized);

      return {
        ...item,
        pendingItemQuantity: pending,
        isAnalyzed: pending === 0,
      };
    });
  }, [billingItems, generalItemsByProcedure, itemDiscounts, items]);
  const quantitySummaryItems = useMemo(
    () => normalizeHonorariaQuantities(effectiveItems),
    [effectiveItems],
  );

  const accounts = useMemo(() => {
    const grouped = new Map();
    sortItemsByBillingAccountOrder(effectiveItems, billingItems).forEach((item) => {
      const number = item.accountNumber || "Não informada";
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
    return [...grouped.values()].map((account) => ({
      ...account,
      totals: calculateQuantityTotals(normalizeHonorariaQuantities(account.items)),
    }));
  }, [billingItems, effectiveItems]);
  const [expandedAccounts, toggleExpandedAccount] = useExpandedAccounts(accounts, auditNumber);

  function toggleAccount(number) {
    setSelectedItem(null);
    toggleExpandedAccount(number);
  }

  function handleAccessRouteChange(item, route) {
    setRequestState((current) =>
      current.key === requestKey
        ? {
            ...current,
            items: current.items.map((currentItem) =>
              currentItem.id === item.id
                ? { ...currentItem, accessRouteCode: route.code, accessRoute: route.description }
                : currentItem,
            ),
          }
        : current,
    );
    onRefreshAudit?.();
  }

  if (!isLoading && !error && !accounts.length) {
    return (
      <AuditAccountEmptyState label="Honorários da análise">
        Nenhum honorário encontrado para esta análise.
      </AuditAccountEmptyState>
    );
  }

  if (isLoading && !accounts.length) {
    return (
      <section className="account-general account-honoraria" aria-label="Honorários da análise" />
    );
  }

  return (
    <section className="account-general account-honoraria" aria-label="Honorários da análise">
      {error && (
        <p className="honoraria-error" role="alert">
          {error}
        </p>
      )}
      <div className={`account-guides-list${expandedAccounts.length ? " has-expanded-guide" : ""}`}>
        {accounts.map((account) => {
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
                  {[
                    `Qtd. cobrada: ${account.totals.billed}`,
                    `Qtd. glosada: ${account.totals.discounted}`,
                    `Qtd. autorizada: ${account.totals.authorized}`,
                    `Qtd. pendente: ${account.totals.pending}`,
                  ].join(" | ")}
                </span>
              </button>
              {isExpanded && (
                <AccountHonorariaTable
                  auditNumber={auditNumber}
                  transactionId={transactionId}
                  accountNumber={account.number}
                  items={account.items}
                  selectedItem={selectedItem}
                  onSelect={setSelectedItem}
                  onSelectOccurrenceItem={onSelectOccurrenceItem}
                  onOpenOccurrences={onOpenOccurrences}
                  isTotalDiscounted={isTotalDiscounted}
                  onDiscountItem={onDiscountItem}
                  onAccessRouteChange={handleAccessRouteChange}
                  isReadOnly={isReadOnly}
                />
              )}
            </article>
          );
        })}
      </div>
      <AccountFooter items={quantitySummaryItems} showValues={false} showQuantities />
    </section>
  );
}

function normalizeHonorariaQuantities(items) {
  return items.map((item) => {
    const billed = Number(item.summaryBilledQuantity ?? item.billedQuantity) || 0;
    const discounted = Number(item.summaryDiscountedQuantity ?? item.discountedItemQuantity) || 0;
    const authorized =
      Number(item.summaryAuthorizedQuantity ?? item.finalQuantity ?? billed - discounted) || 0;

    return {
      ...item,
      summaryBilledQuantity: billed,
      summaryDiscountedQuantity: discounted,
      summaryAuthorizedQuantity: authorized,
      pendingItemQuantity:
        Number(item.pendingItemQuantity ?? Math.max(0, billed - discounted - authorized)) || 0,
    };
  });
}

export default AccountHonoraria;
