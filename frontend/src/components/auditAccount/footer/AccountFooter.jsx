import { useContext, useEffect, useMemo, useRef, useState } from "react";

import { formatCurrency } from "../../../utils/currency";
import {
  hasCompleteCurrencyValues,
  sumCurrencyField,
  unavailableCurrencyTotals,
} from "../../../utils/billingTotals";
import { calculateQuantityTotals } from "../shared/accountGuideConfig";
import AdvanceAuditFooterContext from "../advanceAudit/AdvanceAuditFooterContext";
import { ADVANCE_AUDIT_CATEGORY_TABS } from "../advanceAudit/advanceAuditCategories";
import "./AccountFooter.css";

function AccountFooter({
  items = [],
  totalQuantity = items.length,
  showValues = true,
  showQuantities = false,
  showBillingTotals = true,
}) {
  const footerRef = useRef(null);
  const [layout, setLayout] = useState(null);
  const advanceAuditData = useContext(AdvanceAuditFooterContext);
  const totals = showValues ? calculateTotals(items) : null;
  const quantityTotals = showQuantities ? calculateQuantityTotals(items) : null;
  const advanceTotals = useMemo(
    () => calculateAdvanceAuditTotals(advanceAuditData),
    [advanceAuditData],
  );

  useEffect(() => {
    const footer = footerRef.current;
    const container = footer?.closest(
      ".account-general, .account-guides, .account-procedures, .audit-account-tab-content",
    );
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
      {showBillingTotals &&
        (showQuantities ? (
          <div className="account-footer-group" aria-label="Totais dos itens faturados">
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
          </div>
        ) : (
          <div className="account-footer-group" aria-label="Totais da aba">
            <TotalField label="Quantidade total" value={String(totalQuantity)} />
            {showValues && (
              <>
                <TotalField label="Valor total" value={totals.total} />
                <TotalField label="Valor glosa total" value={totals.discount} variant="discount" />
                <TotalField label="Valor final total" value={totals.final} variant="final" />
              </>
            )}
          </div>
        ))}
      {advanceTotals.guideCount > 0 && (
        <div className="account-footer-group account-footer-group--advance">
          <strong className="account-footer-group-title">Auditoria antecipada</strong>
          <TotalField label="Guias" value={advanceTotals.guideCount} />
          <TotalField label="Itens" value={advanceTotals.itemCount} />
          <TotalField label="Qtd. solicitada" value={advanceTotals.requested} />
          <TotalField label="Qtd. glosada" value={advanceTotals.discounted} variant="discount" />
          <TotalField label="Qtd. autorizada" value={advanceTotals.authorized} variant="final" />
          <TotalField label="Qtd. pendente" value={advanceTotals.pending} />
        </div>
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

const quantityFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });

function calculateAdvanceAuditTotals(data = {}) {
  const guides = Array.isArray(data.guides) ? data.guides : [];
  const allItems = Array.isArray(data.items) ? data.items : [];
  const showForCurrentTab =
    data.activeTab === "Conta geral" ||
    data.activeTab === "Guias" ||
    data.activeTab === "Aud. antecipada" ||
    ADVANCE_AUDIT_CATEGORY_TABS.includes(data.activeTab);
  const filterByCategory = ADVANCE_AUDIT_CATEGORY_TABS.includes(data.activeTab);
  if (!showForCurrentTab) {
    return {
      guideCount: 0,
      itemCount: 0,
      requested: "0",
      discounted: "0",
      authorized: "0",
      pending: "0",
    };
  }
  const items = filterByCategory
    ? allItems.filter((item) => String(item.category || "").trim() === data.activeTab)
    : allItems;
  const guideCount = filterByCategory
    ? new Set(items.map((item) => String(item.guideSequence || "")).filter(Boolean)).size
    : guides.length;
  const totals = items.reduce(
    (result, item) => {
      const requested = Number(item.requestedQuantity) || 0;
      const authorized = Number(item.authorizedQuantity) || 0;
      result.requested += requested;
      result.authorized += authorized;
      const notAuthorized = Math.max(0, requested - authorized);
      if (item.releasedAt) result.discounted += notAuthorized;
      else result.pending += notAuthorized;
      return result;
    },
    { requested: 0, discounted: 0, authorized: 0, pending: 0 },
  );

  return {
    guideCount,
    itemCount: items.length,
    requested: quantityFormatter.format(totals.requested),
    discounted: quantityFormatter.format(totals.discounted),
    authorized: quantityFormatter.format(totals.authorized),
    pending: quantityFormatter.format(totals.pending),
  };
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
