import { useEffect, useRef, useState } from "react";

import { formatCurrency, hasCurrencyValue, parseCurrency } from "../../../utils/currency";
import "./AccountFooter.css";

function AccountFooter({ items = [], totalQuantity = items.length, showValues = true }) {
  const footerRef = useRef(null);
  const [layout, setLayout] = useState(null);
  const totals = calculateTotals(items);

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
      <TotalField label="Quantidade total" value={String(totalQuantity)} />
      {showValues && <>
        <TotalField label="Valor total" value={totals.total} />
        <TotalField label="Valor glosa total" value={totals.discount} variant="discount" />
        <TotalField
          label="Valor final total"
          value={totals.final}
          variant="final"
        />
      </>}
    </footer>
  );
}

function TotalField({ label, value, variant = "" }) {
  return <div className={`account-footer-field ${variant}`}><span>{label}</span><strong>{value}</strong></div>;
}

function calculateTotals(items) {
  if (!items.length) {
    return {
      total: formatCurrency(0),
      discount: formatCurrency(0),
      final: formatCurrency(0),
    };
  }

  if (
    items.some(
      (item) => !hasCurrencyValue(item.currentValue) || !hasCurrencyValue(item.auditedValue),
    )
  ) {
    return { total: "Informar Valor", discount: "Informar Valor", final: "Informar Valor" };
  }

  const total = items.reduce((sum, item) => sum + parseCurrency(item.currentValue), 0);
  const discount = items.reduce((sum, item) => sum + parseCurrency(item.auditedValue), 0);

  return { total: formatCurrency(total), discount: formatCurrency(discount), final: formatCurrency(total - discount) };
}

export default AccountFooter;
