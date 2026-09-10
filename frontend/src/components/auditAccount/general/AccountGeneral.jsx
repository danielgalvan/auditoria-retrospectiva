import { useMemo, useState } from "react";

import {
  formatCurrency,
  hasCurrencyValue,
  isPositiveCurrency,
  parseCurrency,
} from "../../../utils/currency";
import AccountFooter from "../footer/AccountFooter";
import "./AccountGeneral.css";
import ItemDiscountHistory from "../actions/ItemDiscountHistory";

function AccountGeneral({ items, isTotalDiscounted, onDiscountItem }) {
  const [expandedGuides, setExpandedGuides] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const guideDefinitions = useMemo(
    () => buildGuideDefinitions(items),
    [items],
  );
  const guides = useMemo(
    () =>
      guideDefinitions.map((guide) => ({
        ...guide,
        items: guide.items || [],
      })),
    [guideDefinitions],
  );

  function toggleGuide(number) {
    setSelectedItem(null);
    setExpandedGuides((current) =>
      current.includes(number)
        ? current.filter((guideNumber) => guideNumber !== number)
        : [...current, number],
    );
  }

  return (
    <section
      className="account-general"
      aria-label="Guias da conta"
      onClick={() => setSelectedItem(null)}
    >
      <div className="account-guides-list">
        {guides.map((guide) => {
          const isExpanded = expandedGuides.includes(guide.number);
          const totals = calculateGuideTotals(guide.items);
          return (
            <article
              key={guide.number}
              className={`account-guide${isExpanded ? " is-expanded" : ""}`}
            >
              <button
                type="button"
                className="account-guide-header"
                onClick={() => toggleGuide(guide.number)}
                aria-expanded={isExpanded}
              >
                <span className="account-guide-title">
                  <span className="account-guide-arrow" aria-hidden="true">
                    ›
                  </span>
                  <strong>Guia {guide.number}</strong> — {guide.label}
                  <span
                    className={`guide-status ${getGuideStatusClass(guide.status)}`}
                  >
                    {guide.status}
                  </span>
                </span>
                <span className="account-guide-values">
                  Valor total: {totals.total} | Valor glosa total:{" "}
                  {totals.discount} | Valor final total: {totals.paid}
                </span>
              </button>
              {isExpanded && (
                <GuideTable
                  guideNumber={guide.number}
                  items={guide.items}
                  selectedItem={selectedItem}
                  onSelect={setSelectedItem}
                  isTotalDiscounted={isTotalDiscounted}
                  onDiscountItem={onDiscountItem}
                />
              )}
            </article>
          );
        })}
      </div>
      <AccountFooter items={items} />
    </section>
  );
}

function GuideTable({
  guideNumber,
  items,
  selectedItem,
  onSelect,
  isTotalDiscounted,
  onDiscountItem,
}) {
  return (
    <div className="account-guide-table-wrap">
      <table className="account-guide-table">
        <thead>
          <tr>
            <th>Data/hora</th>
            <th>Tabela</th>
            <th>Código</th>
            <th>Descrição</th>
            <th title="Valor unitário">Valor unit.</th>
            <th>Porte</th>
            <th title="Quantidade cobrada">Qtd. cobrada</th>
            <th>Valor total</th>
            <th title="Quantidade de itens glosados">Qtd. item glosa</th>
            <th>Valor glosa total</th>
            <th title="Quantidade autorizada">Qtd. autorizada</th>
            <th>Valor final</th>
            {!isTotalDiscounted && <th>Ações</th>}
          </tr>
        </thead>
        <tbody>
          {items.length ? (
            items.map((item) => {
              const itemId = `${guideNumber}-${item.number}`;
              return (
                <tr
                  key={item.id || item.number}
                  className={selectedItem === itemId ? "is-selected" : ""}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(itemId);
                  }}
                >
                  <td>
                    {item.date} {item.startTime}
                  </td>
                  <td>{item.tableDescription}</td>
                  <td>{item.number}</td>
                  <td>{item.type}</td>
                  <td>{item.unitValue}</td>
                  <td>{item.port}</td>
                  <td>{item.billedQuantity}</td>
                  <td>{item.currentValue}</td>
                  <td>{item.discountedItemQuantity ?? 0}</td>
                  <td
                    className={
                      isPositiveCurrency(item.auditedValue)
                        ? "discount-value"
                        : ""
                    }
                  >
                    {item.auditedValue}
                  </td>
                  <td>{item.finalQuantity}</td>
                  <td
                    className={
                      isPositiveCurrency(item.finalValue)
                        ? "final-value"
                        : ""
                    }
                  >
                    {formatItemCurrency(item.finalValue)}
                  </td>
                  {!isTotalDiscounted && (
                    <td>
                      <button
                        type="button"
                        className="item-discount-button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDiscountItem(item);
                        }}
                      >
                        Glosar Item
                      </button>
                      {item.discountedItemQuantity > 0 && (
                        <button
                          type="button"
                          className="item-discount-button item-discount-revert-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDiscountItem({ ...item, revertDiscount: true });
                          }}
                        >
                          Reverter Glosa Total
                        </button>
                      )}
                      <ItemDiscountHistory item={item} />
                    </td>
                  )}
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={isTotalDiscounted ? "12" : "13"} className="empty-guide-cell">
                Informar Valor
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function calculateGuideTotals(items) {
  if (
    !items.length ||
    items.some(
      (item) => !hasCurrencyValue(item.currentValue) || !hasCurrencyValue(item.auditedValue),
    )
  ) {
    return {
      total: "Informar Valor",
      discount: "Informar Valor",
      paid: "Informar Valor",
    };
  }

  const total = items.reduce(
    (sum, item) => sum + parseCurrency(item.currentValue),
    0,
  );
  const discount = items.reduce(
    (sum, item) => sum + parseCurrency(item.auditedValue),
    0,
  );

  return {
    total: formatCurrency(total),
    discount: formatCurrency(discount),
    paid: formatCurrency(items.reduce((sum, item) => sum + parseCurrency(item.finalValue), 0)),
  };
}

function formatItemCurrency(value) {
  if (!hasCurrencyValue(value)) {
    return "Informar Valor";
  }
  return formatCurrency(value);
}

function buildGuideDefinitions(items) {
  const guideNumbers = [
    ...new Set(items.map((item) => item.guideNumber).filter(Boolean)),
  ];
  if (!guideNumbers.length) return [];

  return guideNumbers.map((number) => {
    const guideItem = items.find((item) => item.guideNumber === number);
    return {
      number,
      label: guideItem?.type || "Tipo de guia não informado",
      status: guideItem?.guideStatus || "Status não informado",
      items: guideItem?.guideItems || [],
    };
  });
}

function getGuideStatusClass(status) {
  const normalizedStatus = String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalizedStatus.startsWith("autoriz")) return "authorized";
  if (normalizedStatus.startsWith("em analis")) return "in-analysis";
  if (normalizedStatus.startsWith("negad")) return "denied";
  return "unknown";
}

export default AccountGeneral;
