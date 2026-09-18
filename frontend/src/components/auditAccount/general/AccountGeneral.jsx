import { useMemo, useState } from "react";
import AccountFooter from "../footer/AccountFooter";
import "./AccountGeneral.css";
import AccountGuideTable from "./AccountGuideTable";
import {
  buildGuideDefinitions,
  calculateGuideTotals,
  getGuideStatusClass,
} from "./accountGuideCalculations";

function AccountGeneral({ items, isTotalDiscounted, onDiscountItem, isReadOnly = false }) {
  const [expandedGuides, setExpandedGuides] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const guideDefinitions = useMemo(() => buildGuideDefinitions(items), [items]);
  const guides = useMemo(
    () =>
      guideDefinitions.map((guide) => ({
        ...guide,
        items: guide.items || [],
      })),
    [guideDefinitions],
  );
  const footerItems = useMemo(() => guides.flatMap((guide) => guide.items), [guides]);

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
                  <strong>
                    {guide.groupLabel} {guide.number}
                  </strong>{" "}
                  — {guide.label}
                  <span className={`guide-status ${getGuideStatusClass(guide.status)}`}>
                    {guide.status}
                  </span>
                </span>
                <span className="account-guide-values">
                  Valor total: {totals.total} | Valor glosa total: {totals.discount} | Valor final
                  total: {totals.paid}
                </span>
              </button>
              {isExpanded && (
                <AccountGuideTable
                  guideNumber={guide.number}
                  items={guide.items}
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
      <AccountFooter items={footerItems} />
    </section>
  );
}

export default AccountGeneral;
