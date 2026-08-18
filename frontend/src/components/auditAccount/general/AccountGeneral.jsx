import { useMemo, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "./AccountGeneral.css";
import ItemDiscountHistory from "../actions/ItemDiscountHistory";

const guideTemplates = [
  { number: "88210", label: "SP/SADT", status: "Pendente" },
  { number: "88215", label: "Honorário individual", status: "Auditada" },
  { number: "88221", label: "SP/SADT", status: "Auditada" },
];

function AccountGeneral({ items, isTotalDiscounted, onDiscountItem }) {
  const [expandedGuides, setExpandedGuides] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const guideDefinitions = useMemo(
    () => buildGuideDefinitions(items, guideTemplates),
    [items],
  );
  const guides = useMemo(
    () =>
      guideDefinitions.map((guide, index) => ({
        ...guide,
        items: items.filter((item, itemIndex) =>
          item.guideNumber
            ? item.guideNumber === guide.number
            : itemIndex % guideDefinitions.length === index,
        ),
      })),
    [guideDefinitions, items],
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
                    className={`guide-status ${guide.status === "Pendente" ? "pending" : "audited"}`}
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
            <th>Alertas</th>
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
                  key={item.number}
                  className={selectedItem === itemId ? "is-selected" : ""}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(itemId);
                  }}
                >
                  <td>
                    {item.date} {item.startTime}
                  </td>
                  <td />
                  <td>{item.table}</td>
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
                      isPositiveCurrency(
                        calculatePaidValue(item.currentValue, item.auditedValue),
                      )
                        ? "final-value"
                        : ""
                    }
                  >
                    {calculatePaidValue(item.currentValue, item.auditedValue)}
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
              <td colSpan={isTotalDiscounted ? "13" : "14"} className="empty-guide-cell">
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
    items.some((item) => !item.currentValue || !item.auditedValue)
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
    paid: formatCurrency(total - discount),
  };
}

function calculatePaidValue(totalValue, discountValue) {
  if (!totalValue || !discountValue) return "Informar Valor";
  return formatCurrency(
    parseCurrency(totalValue) - parseCurrency(discountValue),
  );
}

function parseCurrency(value) {
  return Number(
    value.replace("R$", "").replace(/\./g, "").replace(",", ".").trim(),
  );
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function isPositiveCurrency(value) {
  return value && parseCurrency(value) > 0;
}

function buildGuideDefinitions(items, fallbackGuides) {
  const guideNumbers = [
    ...new Set(items.map((item) => item.guideNumber).filter(Boolean)),
  ];
  if (!guideNumbers.length) return fallbackGuides;

  return guideNumbers.map((number, index) => ({
    number,
    label: index === 1 ? "Honorário individual" : "SP/SADT",
    status: index === 0 ? "Pendente" : "Auditada",
  }));
}

export default AccountGeneral;
