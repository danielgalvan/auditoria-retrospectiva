import { useEffect, useMemo, useRef, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountGuideItems.css";
import { calculateTotals } from "./accountGuideConfig";
import ItemDiscountHistory from "../actions/ItemDiscountHistory";

function AccountGuideItems({
  audit,
  items = [],
  title,
  guideLabel,
  details,
  columns,
  tableClassName = "",
  isTotalDiscounted,
  onDiscountItem,
}) {
  const [expandedGuides, setExpandedGuides] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const containerRef = useRef(null);
  const scrollbarRef = useRef(null);
  const syncingScrollRef = useRef(false);
  const [scrollWidth, setScrollWidth] = useState(0);
  const [scrollbarLayout, setScrollbarLayout] = useState(null);

  const guides = useMemo(() => {
    const numbers = [
      ...new Set(items.map((item) => item.guideNumber).filter(Boolean)),
    ];
    return numbers.map((number, index) => {
      const guideItems = items.filter((item) => item.guideNumber === number);
      return {
        number,
        label: guideLabel,
        status: index === 0 ? "Pendente" : "Auditada",
        items: guideItems,
        totals: calculateTotals(guideItems),
      };
    });
  }, [guideLabel, items]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const updateScrollWidth = () => {
      const tables = [
        ...container.querySelectorAll(".account-item-table-scroll"),
      ];
      setScrollWidth(Math.max(0, ...tables.map((table) => table.scrollWidth)));
      const { left, width } = container.getBoundingClientRect();
      setScrollbarLayout({ left, width });
    };

    updateScrollWidth();
    const observer = new ResizeObserver(updateScrollWidth);
    container
      .querySelectorAll(".account-item-table-scroll")
      .forEach((table) => observer.observe(table));
    window.addEventListener("resize", updateScrollWidth);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScrollWidth);
    };
  }, [expandedGuides, items]);

  function toggleGuide(number) {
    setSelectedItem(null);
    setExpandedGuides((current) =>
      current.includes(number)
        ? current.filter((guideNumber) => guideNumber !== number)
        : [...current, number],
    );
  }

  function syncScroll(source) {
    if (syncingScrollRef.current) return;
    syncingScrollRef.current = true;
    containerRef.current
      ?.querySelectorAll(".account-item-table-scroll")
      .forEach((table) => {
        if (table !== source) table.scrollLeft = source.scrollLeft;
      });
    if (scrollbarRef.current !== source)
      scrollbarRef.current.scrollLeft = source.scrollLeft;
    requestAnimationFrame(() => {
      syncingScrollRef.current = false;
    });
  }

  return (
    <section
      ref={containerRef}
      className="account-general account-item-list"
      aria-label={title}
      onClick={() => setSelectedItem(null)}
    >
      <div className="account-guides-list">
        {guides.map((guide) => {
          const expanded = expandedGuides.includes(guide.number);
          return (
            <article
              key={guide.number}
              className={`account-guide${expanded ? " is-expanded" : ""}`}
            >
              <button
                type="button"
                className="account-guide-header"
                onClick={() => toggleGuide(guide.number)}
                aria-expanded={expanded}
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
                  Valor total: {guide.totals.total} | Valor glosa total:{" "}
                  {guide.totals.discount} | Valor final total:{" "}
                  {guide.totals.final}
                </span>
              </button>
              {expanded && (
                <>
                  <GuideDetails audit={audit} guide={guide} details={details} />
                  <ItemsTable
                    guide={guide}
                    columns={columns}
                    tableClassName={tableClassName}
                    selectedItem={selectedItem}
                    onSelect={setSelectedItem}
                    onScroll={syncScroll}
                    isTotalDiscounted={isTotalDiscounted}
                    onDiscountItem={onDiscountItem}
                  />
                </>
              )}
            </article>
          );
        })}
      </div>
      {scrollWidth > 0 && (
        <div
          ref={scrollbarRef}
          className="procedure-shared-scrollbar"
          style={scrollbarLayout ?? undefined}
          onScroll={(event) => syncScroll(event.currentTarget)}
        >
          <div style={{ width: scrollWidth }} />
        </div>
      )}
      <AccountFooter
        items={guides.map((guide) => ({
          currentValue: guide.totals.total,
          auditedValue: guide.totals.discount,
        }))}
        totalQuantity={items.length}
      />
    </section>
  );
}

function GuideDetails({ audit, guide, details }) {
  return (
    <div className="procedure-guide-details">
      {details.map((detail) => (
        <div className="procedure-detail" key={detail.label}>
          <span>{detail.label}</span>
          <strong>{detail.value(audit, guide) || "—"}</strong>
        </div>
      ))}
    </div>
  );
}

function ItemsTable({
  guide,
  columns,
  tableClassName,
  selectedItem,
  onSelect,
  onScroll,
  isTotalDiscounted,
  onDiscountItem,
}) {
  return (
    <div
      className="account-guide-table-wrap account-item-table-scroll"
      onScroll={(event) => onScroll(event.currentTarget)}
    >
      <table
        className={`account-guide-table procedure-table ${tableClassName}`}
      >
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label} title={column.title}>
                {column.label}
              </th>
            ))}
            {!isTotalDiscounted && <th>Ações</th>}
          </tr>
        </thead>
        <tbody>
          {guide.items.map((item) => {
            const itemId = `${guide.number}-${item.number}`;
            return (
              <tr
                key={item.number}
                className={selectedItem === itemId ? "is-selected" : ""}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(itemId);
                }}
              >
                {columns.map((column) => (
                  <td
                    key={column.label}
                    className={column.className?.(item) || ""}
                  >
                    {column.value(item)}
                  </td>
                ))}
                {!isTotalDiscounted && (
                  <td>
                    <>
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
                    </>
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

export default AccountGuideItems;
