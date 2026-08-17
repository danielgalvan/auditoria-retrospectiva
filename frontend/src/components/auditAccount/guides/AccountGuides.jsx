import { useMemo, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "./AccountGuides.css";

const guideDefinitions = [
  { number: "88210", alert: "warning" },
  { number: "88215", alert: "ok" },
  { number: "88221", alert: "ok" },
];

function AccountGuides({ audit, items }) {
  const [selectedGuide, setSelectedGuide] = useState(null);
  const activeGuideDefinitions = useMemo(() => {
    const guideNumbers = [...new Set(items.map((item) => item.guideNumber).filter(Boolean))];
    return guideNumbers.length ? guideNumbers.map((number) => ({ number, alert: "" })) : guideDefinitions;
  }, [items]);
  const guides = useMemo(() => activeGuideDefinitions.map((guide, index) => {
    const guideItems = items.filter((item, itemIndex) => item.guideNumber ? item.guideNumber === guide.number : itemIndex % activeGuideDefinitions.length === index);
    const totals = calculateTotals(guideItems);

    return {
      ...guide,
      provider: audit?.provider || "Informar Valor",
      issuedDate: audit?.receivedDate || "Informar Valor",
      currentValue: totals.total,
      auditedValue: totals.discount,
    };
  }), [activeGuideDefinitions, audit, items]);

  return (
    <section className="account-guides" aria-label="Guias da conta" onClick={() => setSelectedGuide(null)}>
      <div className="account-guides-table-wrap">
        <table className="account-guides-table">
          <thead><tr><th>Alertas</th><th>Guia</th><th>Prestador</th><th>Data de emissão</th></tr></thead>
          <tbody>
            {guides.map((guide) => <tr
              key={guide.number}
              className={selectedGuide === guide.number ? "is-selected" : ""}
              onClick={(event) => { event.stopPropagation(); setSelectedGuide(guide.number); }}
            >
              <td className="guide-alert" />
              <td><span className="guide-number">{guide.number}</span></td>
              <td>{guide.provider}</td>
              <td>{guide.issuedDate}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <AccountFooter items={guides} showValues={false} />
    </section>
  );
}

function calculateTotals(items) {
  if (!items.length || items.some((item) => !item.currentValue || !item.auditedValue)) {
    return { total: "Informar Valor", discount: "Informar Valor" };
  }

  return {
    total: formatCurrency(items.reduce((sum, item) => sum + parseCurrency(item.currentValue), 0)),
    discount: formatCurrency(items.reduce((sum, item) => sum + parseCurrency(item.auditedValue), 0)),
  };
}

function parseCurrency(value) { return Number(value.replace("R$", "").replace(/\./g, "").replace(",", ".").trim()); }
function formatCurrency(value) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value); }

export default AccountGuides;
