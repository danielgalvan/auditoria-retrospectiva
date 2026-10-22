import { useEffect, useRef, useState } from "react";

import { formatCurrency } from "../../../utils/currency";
import {
  hasCompleteCurrencyValues,
  sumCurrencyField,
  unavailableCurrencyTotals,
} from "../../../utils/billingTotals";
import { calculateQuantityTotals } from "../shared/accountGuideConfig";
import "./AccountFooter.css";

function AccountFooter({
  items = [],
  totalQuantity = items.length,
  showValues = true,
  showQuantities = false,
}) {
  const footerRef = useRef(null);
  const [layout, setLayout] = useState(null);
  const totals = showValues ? calculateTotals(items) : null;
  const quantityTotals = showQuantities ? calculateQuantityTotals(items) : null;

  useEffect(() => {
    const footer = footerRef.current;
    const container = footer?.closest(".account-general, .account-guides, .account-procedures");
    if (!container) return undefined;

    const updateLayout = () => {
      const { left, width } = container.getBoundingClientRect();
      setLayout({ left, width });
    };

    updateLayout();
    const observer = new ResizeObserver(updateLayout);
    observer.observe(container);
    window.addEventListener("resize", updateLayout);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateLayout);
    };
  }, []);

  return (
    <footer
      ref={footerRef}
      className="account-footer"
      aria-label="Totais da aba"
      style={layout ? { left: layout.left, width: layout.width } : undefined}
    >
      {showQuantities ? (
        <>
          <TotalField label="Quantidade cobrada" value={quantityTotals.billed} />
          <TotalField
            label="Quantidade glosada"
            value={quantityTotals.discounted}
            variant="discount"
          />
          <TotalField
            label="Quantidade autorizada"
            value={quantityTotals.authorized}
            variant="final"
          />
          <TotalField label="Quantidade pendente" value={quantityTotals.pending} />
        </>
      ) : (
        <>
          <TotalField label="Quantidade total" value={String(totalQuantity)} />
          {showValues && (
            <>
              <TotalField label="Valor total" value={totals.total} />
              <TotalField label="Valor glosa total" value={totals.discount} variant="discount" />
              <TotalField label="Valor final total" value={totals.final} variant="final" />
            </>
          )}
        </>
      )}
    </footer>
  );
}

function TotalField({ label, value, variant = "" }) {
  return (
    <div className={`account-footer-field ${variant}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function calculateTotals(items) {
  if (!items.length) {
    return {
      total: formatCurrency(0),
      discount: formatCurrency(0),
      final: formatCurrency(0),
    };
  }

  if (!hasCompleteCurrencyValues(items, ["currentValue", "auditedValue"])) {
    return unavailableCurrencyTotals(["total", "discount", "final"]);
  }

  const total = sumCurrencyField(items, "currentValue");
  const discount = sumCurrencyField(items, "auditedValue");

  return {
    total: formatCurrency(total),
    discount: formatCurrency(discount),
    final: formatCurrency(total - discount),
  };
}

export default AccountFooter;
