import { useEffect, useMemo, useRef, useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";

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
  groupLabel = "Guia",
  showStatus = true,
  details,
  columns,
  tableClassName = "",
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly = false,
}) {
  const [expandedGuides, setExpandedGuides] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const containerRef = useRef(null);

  const guides = useMemo(() => {
    const numbers = [
      ...new Set(items.map((item) => item.guideNumber).filter(Boolean)),
    ];
    return numbers.map((number) => {
      const guideItems = items.filter((item) => item.guideNumber === number);
      const guideItem = guideItems[0];
      return {
        number,
        groupLabel: guideItem?.groupLabel || groupLabel,
        label: guideItem?.guideLabel || guideLabel,
        status: guideItem?.guideStatus || "",
        items: guideItems,
        totals: calculateTotals(guideItems),
      };
    });
  }, [groupLabel, guideLabel, items]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const updateAvailableHeight = () => {
      const { top } = container.getBoundingClientRect();
      const availableHeight = Math.max(160, window.innerHeight - top - 102);
      container.style.setProperty(
        "--account-guide-list-max-height",
        `${availableHeight}px`,
      );
    };

    updateAvailableHeight();
    window.addEventListener("resize", updateAvailableHeight);
    window.addEventListener("scroll", updateAvailableHeight, true);

    return () => {
      window.removeEventListener("resize", updateAvailableHeight);
      window.removeEventListener("scroll", updateAvailableHeight, true);
    };
  }, []);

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
      ref={containerRef}
      className="account-general account-item-list"
      aria-label={title}
      onClick={() => setSelectedItem(null)}
    >
      <div
        className={`account-guides-list${
          expandedGuides.length ? " has-expanded-guide" : ""
        }`}
      >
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
                  <strong>{guide.groupLabel} {guide.number}</strong> — {guide.label}
                  {showStatus && guide.status && (
                    <span
                      className={`guide-status ${getGuideStatusClass(guide.status)}`}
                    >
                      {guide.status}
                    </span>
                  )}
                </span>
                <span className="account-guide-values">
                  Valor total: {guide.totals.total} | Valor glosa total:{" "}
                  {guide.totals.discount} | Valor final total:{" "}
                  {guide.totals.final}
                </span>
                {expanded && (
                  <GuideDetails audit={audit} guide={guide} details={details} />
                )}
              </button>
              {expanded && (
                <ItemsTable
                  guide={guide}
                  columns={columns}
                  tableClassName={tableClassName}
                  selectedItem={selectedItem}
                  onSelect={setSelectedItem}
                  isTotalDiscounted={isTotalDiscounted}
                  onDiscountItem={onDiscountItem}
                  isReadOnly={isReadOnly}
                />
              )}
            </article>
          );
        })}
      </div>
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
    <span className="procedure-guide-details">
      {details.map((detail) => (
        <span className="procedure-detail" key={detail.label}>
          <span>{detail.label}</span>
          <strong>{detail.value(audit, guide) || "—"}</strong>
        </span>
      ))}
    </span>
  );
}

function ItemsTable({
  guide,
  columns,
  tableClassName,
  selectedItem,
  onSelect,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
}) {
  return (
    <div
      className="account-guide-table-wrap account-item-table-scroll"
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
            const itemId = `${guide.number}-${item.id || item.number}`;
            return (
              <tr
                key={item.id || item.number}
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
                        disabled={isReadOnly}
                        title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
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
                          disabled={isReadOnly}
                          title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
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

function getGuideStatusClass(status) {
  const normalizedStatus = String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalizedStatus.startsWith("analise concluida") || normalizedStatus.startsWith("autoriz")) return "authorized";
  if (normalizedStatus.startsWith("pendente") || normalizedStatus.startsWith("em analis")) return "in-analysis";
  if (normalizedStatus.startsWith("impede") || normalizedStatus.startsWith("negad")) return "denied";
  return "unknown";
}

export default AccountGuideItems;
