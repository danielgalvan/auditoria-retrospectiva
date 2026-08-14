import { useEffect, useMemo, useRef, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountProcedures.css";

const procedureGuides = [
  { number: "88210", label: "SP/SADT", status: "Pendente" },
  { number: "88221", label: "SP/SADT", status: "Auditada" },
  { number: "88244", label: "SP/SADT", status: "Crítica" },
];

const packageGuides = [
  { number: "88210", label: "Pacote", status: "Auditada" },
  { number: "88230", label: "Pacote", status: "Pendente" },
  { number: "88244", label: "Pacote", status: "Crítica" },
];

const dailyGuides = [
  { number: "88210", label: "Internação", status: "Auditada" },
];

const feeGuides = [
  { number: "88210", label: "Internação", status: "Auditada" },
];

function AccountProcedures({ audit, items, variant = "procedures" }) {
  const [expandedGuides, setExpandedGuides] = useState([]);
  const [selectedProcedure, setSelectedProcedure] = useState(null);
  const proceduresRef = useRef(null);
  const sharedScrollbarRef = useRef(null);
  const syncingScrollRef = useRef(false);
  const [scrollWidth, setScrollWidth] = useState(0);
  const [scrollbarLayout, setScrollbarLayout] = useState(null);
  const guideDefinitions = variant === "packages" ? packageGuides : variant === "dailies" ? dailyGuides : variant === "fees" ? feeGuides : procedureGuides;
  const guides = useMemo(() => guideDefinitions.map((guide, index) => {
    const guideItems = items.filter((_, itemIndex) => itemIndex % guideDefinitions.length === index);
    const totals = calculateTotals(guideItems);
    return { ...guide, items: guideItems, currentValue: totals.total, auditedValue: totals.discount };
  }), [guideDefinitions, items]);

  function toggleGuide(number) {
    setSelectedProcedure(null);
    setExpandedGuides((current) => current.includes(number)
      ? current.filter((guideNumber) => guideNumber !== number)
      : [...current, number]);
  }

  useEffect(() => {
    const container = proceduresRef.current;
    if (!container) return undefined;

    const updateScrollWidth = () => {
      const tables = [...container.querySelectorAll(".procedure-table-scroll")];
      setScrollWidth(Math.max(0, ...tables.map((table) => table.scrollWidth)));
      const { left, width } = container.getBoundingClientRect();
      setScrollbarLayout({ left, width });
    };

    updateScrollWidth();
    const observer = new ResizeObserver(updateScrollWidth);
    container.querySelectorAll(".procedure-table-scroll").forEach((table) => observer.observe(table));
    window.addEventListener("resize", updateScrollWidth);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScrollWidth);
    };
  }, [expandedGuides, items]);

  function syncScroll(source) {
    if (syncingScrollRef.current) return;
    syncingScrollRef.current = true;
    proceduresRef.current?.querySelectorAll(".procedure-table-scroll").forEach((table) => {
      if (table !== source) table.scrollLeft = source.scrollLeft;
    });
    if (sharedScrollbarRef.current !== source) sharedScrollbarRef.current.scrollLeft = source.scrollLeft;
    requestAnimationFrame(() => { syncingScrollRef.current = false; });
  }

  return (
    <section ref={proceduresRef} className="account-general account-procedures" aria-label={variant === "packages" ? "Pacotes da conta" : variant === "dailies" ? "Diárias da conta" : variant === "fees" ? "Taxas da conta" : "Procedimentos da conta"} onClick={() => setSelectedProcedure(null)}>
      <div className="account-guides-list">
        {guides.map((guide) => {
          const expanded = expandedGuides.includes(guide.number);
          const totals = calculateTotals(guide.items);
          return (
            <article key={guide.number} className={`account-guide${expanded ? " is-expanded" : ""}`}>
              <button type="button" className="account-guide-header" onClick={() => toggleGuide(guide.number)} aria-expanded={expanded}>
                <span className="account-guide-title">
                  <span className="account-guide-arrow" aria-hidden="true">›</span>
                  <strong>Guia {guide.number}</strong> — {guide.label}
                  <span className={`guide-status ${statusClass(guide.status)}`}>{guide.status}</span>
                </span>
                <span className="account-guide-values">Valor total: {totals.total} | Valor glosa total: {totals.discount} | Valor final total: {totals.final}</span>
              </button>
              {expanded && <>
                <GuideDetails audit={audit} guide={guide} variant={variant} />
                <ProcedureTable guideNumber={guide.number} items={guide.items} selectedProcedure={selectedProcedure} onSelect={setSelectedProcedure} onScroll={syncScroll} variant={variant} />
              </>}
            </article>
          );
        })}
      </div>
      {scrollWidth > 0 && <div ref={sharedScrollbarRef} className="procedure-shared-scrollbar" style={scrollbarLayout ?? undefined} onScroll={(event) => syncScroll(event.currentTarget)}><div style={{ width: scrollWidth }} /></div>}
      <AccountFooter items={guides} totalQuantity={items.length} />
    </section>
  );
}

function GuideDetails({ audit, guide, variant }) {
  if (variant === "packages") {
    return <div className="procedure-guide-details package-guide-details">
      <Detail label="Guia Operadora" value={guide.number} /><Detail label="Contratado" value={audit?.provider} /><Detail label="Tipo Faturamento" value="Pacote fechado" />
    </div>;
  }

  if (variant === "dailies") {
    return <div className="procedure-guide-details package-guide-details">
      <Detail label="Guia Operadora" value={guide.number} /><Detail label="Contratado" value={audit?.provider} /><Detail label="Tipo Internação" value={audit?.category} />
    </div>;
  }

  if (variant === "fees") {
    return <div className="procedure-guide-details package-guide-details">
      <Detail label="Guia Operadora" value={guide.number} /><Detail label="Contratado" value={audit?.provider} /><Detail label="Tipo Faturamento" value={audit?.category} />
    </div>;
  }

  return <div className="procedure-guide-details">
    <Detail label="Guia Operadora" value={guide.number} /><Detail label="Guia Principal" value={guide.number} /><Detail label="Nº Guia Prestador" value={audit?.authorization} />
    <Detail label="Contratado" value={audit?.provider} /><Detail label="Rede" value="Informar Valor" /><Detail label="Período Faturamento" value={audit?.receivedDate} />
    <Detail label="Urgência/Emergência" value="Informar Valor" /><Detail label="Tipo Faturamento" value={audit?.category} /><Detail label="Tipo Internação" value="Informar Valor" />
  </div>;
}

function Detail({ label, value }) { return <div className="procedure-detail"><span>{label}</span><strong>{value || "Informar Valor"}</strong></div>; }

function ProcedureTable({ guideNumber, items, selectedProcedure, onSelect, onScroll, variant }) {
  return <div className="account-guide-table-wrap procedure-table-scroll" onScroll={(event) => onScroll(event.currentTarget)}><table className="account-guide-table procedure-table">
    <thead><tr><th>Data</th><th>Alertas</th><th>Hora inicial</th><th>Hora final</th><th>Tabela</th><th>Código</th><th>Descrição</th><th>Valor vigente</th><th>Quantidade autorizada</th><th>Quantidade cobrada</th><th>Quantidade contratada</th><th>Valor total</th><th>Valor glosa total</th><th>Quantidade final</th><th>Valor final</th></tr></thead>
    <tbody>{items.length ? items.map((item) => {
      const id = `${guideNumber}-${item.number}`;
      const finalValue = calculatePaidValue(item.currentValue, item.auditedValue);
      return <tr key={item.number} className={selectedProcedure === id ? "is-selected" : ""} onClick={(event) => { event.stopPropagation(); onSelect(id); }}>
        <td>Informar Valor</td><td /><td>{variant === "packages" || variant === "dailies" || variant === "fees" ? "00:00" : "Informar Valor"}</td><td>Informar Valor</td><td>{variant === "packages" || variant === "dailies" || variant === "fees" ? "PRÓPRIA" : "Informar Valor"}</td><td>{variant === "packages" ? `PCT-${item.number}` : variant === "dailies" ? `DIA-${item.number}` : variant === "fees" ? `TX-${item.number}` : item.number || "Informar Valor"}</td><td>{variant === "packages" ? `Pacote ${item.type || "Informar Valor"}` : variant === "dailies" ? `Diária ${item.type || "Informar Valor"}` : variant === "fees" ? `Taxa ${item.type || "Informar Valor"}` : item.type || "Informar Valor"}</td><td>{item.currentValue || "Informar Valor"}</td><td>Informar Valor</td><td>Informar Valor</td><td>Informar Valor</td><td>{item.currentValue || "Informar Valor"}</td><td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>{item.auditedValue || "Informar Valor"}</td><td>{finalValue}</td><td className="final-value">{finalValue}</td>
      </tr>;
    }) : <tr><td colSpan="15" className="empty-guide-cell">Informar Valor</td></tr>}</tbody>
  </table></div>;
}

function calculateTotals(items) {
  if (!items.length || items.some((item) => !item.currentValue || !item.auditedValue)) return { total: "Informar Valor", discount: "Informar Valor", final: "Informar Valor" };
  const total = items.reduce((sum, item) => sum + parseCurrency(item.currentValue), 0);
  const discount = items.reduce((sum, item) => sum + parseCurrency(item.auditedValue), 0);
  return { total: formatCurrency(total), discount: formatCurrency(discount), final: formatCurrency(total - discount) };
}
function calculatePaidValue(total, discount) { return !total || !discount ? "Informar Valor" : formatCurrency(parseCurrency(total) - parseCurrency(discount)); }
function parseCurrency(value) { return Number(value.replace("R$", "").replace(/\./g, "").replace(",", ".").trim()); }
function formatCurrency(value) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value); }
function isPositiveCurrency(value) { return value && parseCurrency(value) > 0; }
function statusClass(status) { return status === "Pendente" ? "pending" : status === "Crítica" ? "critical" : "audited"; }

export default AccountProcedures;
