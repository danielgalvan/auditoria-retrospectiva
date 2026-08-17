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

const materialGuides = [
  { number: "88210", label: "Internação", status: "Pendente" },
  { number: "88230", label: "Internação", status: "Auditada" },
];

const medicationGuides = [
  { number: "88210", label: "Internação", status: "Auditada" },
];

const medicationItems = [
  { number: "5001234", type: "Dipirona sódica 500mg", date: "04/04", time: "06:00", unit: "AMP", table: "BRASÍNDICE", currentValue: "R$ 56,00", auditedValue: "R$ 0,00", unitValue: "R$ 2,80", authorizedQuantity: 20, billedQuantity: 20, contractedQuantity: 20, finalQuantity: 20, notice: "info" },
  { number: "5009876", type: "Cefalotina 1g", date: "04/04", time: "06:00", unit: "FR", table: "BRASÍNDICE", currentValue: "R$ 88,40", auditedValue: "R$ 0,00", unitValue: "R$ 11,05", authorizedQuantity: 8, billedQuantity: 8, contractedQuantity: 8, finalQuantity: 8, notice: "info" },
  { number: "5012345", type: "Omeprazol 40mg injetável", date: "05/04", time: "18:00", unit: "FR", table: "BRASÍNDICE", currentValue: "R$ 96,00", auditedValue: "R$ 16,00", unitValue: "R$ 8,00", authorizedQuantity: 10, billedQuantity: 12, contractedQuantity: 10, finalQuantity: 10, notice: "warning" },
  { number: "5023456", type: "Morfina 10mg/ml", date: "06/04", time: "22:00", unit: "AMP", table: "BRASÍNDICE", currentValue: "R$ 72,00", auditedValue: "R$ 8,00", unitValue: "R$ 4,50", authorizedQuantity: 16, billedQuantity: 16, contractedQuantity: 16, finalQuantity: 16, notice: "info" },
];

const opmeGuides = [
  { number: "88210", label: "Internação", status: "Pendente" },
];

const opmeItems = [
  { number: "80101015", type: "Placa de titânio", date: "02/04", time: "14:00", unit: "UN", table: "TUSS", currentValue: "R$ 3.200,00", auditedValue: "R$ 800,00", unitValue: "R$ 1.600,00", authorizedQuantity: 2, billedQuantity: 2, contractedQuantity: 1, finalQuantity: 1 },
  { number: "80101023", type: "Parafuso cortical 3,5mm", date: "02/04", time: "14:00", unit: "UN", table: "TUSS", currentValue: "R$ 1.800,00", auditedValue: "R$ 0,00", unitValue: "R$ 180,00", authorizedQuantity: 10, billedQuantity: 10, contractedQuantity: 10, finalQuantity: 10 },
];

const gasGuides = [
  { number: "88210", label: "Internação", status: "Auditada" },
];

const gasItems = [
  { number: "GAS-O2", type: "Oxigênio medicinal (m³)", date: "02/04", startTime: "14:00", endTime: "16:00", table: "PRÓPRIA", currentValue: "R$ 360,00", auditedValue: "R$ 0,00", unitValue: "R$ 12,00", authorizedQuantity: 30, billedQuantity: 30, contractedQuantity: 30, finalQuantity: 30 },
  { number: "GAS-N2O", type: "Óxido nitroso (m³)", date: "02/04", startTime: "14:00", endTime: "16:00", table: "PRÓPRIA", currentValue: "R$ 300,00", auditedValue: "R$ 0,00", unitValue: "R$ 30,00", authorizedQuantity: 10, billedQuantity: 10, contractedQuantity: 10, finalQuantity: 10 },
];

const hemotherapyGuides = [
  { number: "88251", label: "Internação", status: "Auditada" },
];

const hemotherapyItems = [
  { number: "20101015", type: "Transfusão de concentrado de hemácias", date: "05/04", startTime: "11:00", endTime: "12:00", table: "TUSS", currentValue: "R$ 900,00", auditedValue: "R$ 0,00", unitValue: "R$ 450,00", authorizedQuantity: 2, billedQuantity: 2, contractedQuantity: 2, finalQuantity: 2 },
  { number: "20101023", type: "Transfusão de plasma fresco congelado", date: "06/04", startTime: "09:30", endTime: "10:00", table: "TUSS", currentValue: "R$ 480,00", auditedValue: "R$ 0,00", unitValue: "R$ 240,00", authorizedQuantity: 2, billedQuantity: 2, contractedQuantity: 2, finalQuantity: 2 },
];

function AccountProcedures({ audit, items, variant = "procedures" }) {
  const [expandedGuides, setExpandedGuides] = useState([]);
  const [selectedProcedure, setSelectedProcedure] = useState(null);
  const proceduresRef = useRef(null);
  const sharedScrollbarRef = useRef(null);
  const syncingScrollRef = useRef(false);
  const [scrollWidth, setScrollWidth] = useState(0);
  const [scrollbarLayout, setScrollbarLayout] = useState(null);
  const fallbackGuideDefinitions = variant === "packages" ? packageGuides : variant === "dailies" ? dailyGuides : variant === "fees" ? feeGuides : variant === "materials" ? materialGuides : variant === "medications" ? medicationGuides : variant === "opme" ? opmeGuides : variant === "gases" ? gasGuides : variant === "hemotherapy" ? hemotherapyGuides : procedureGuides;
  const guideDefinitions = useMemo(() => {
    const guideNumbers = [...new Set(items.map((item) => item.guideNumber).filter(Boolean))];
    if (!guideNumbers.length) return fallbackGuideDefinitions;
    const label = variant === "materials" || variant === "medications" || variant === "opme" || variant === "gases" || variant === "hemotherapy" ? "Internação" : "SP/SADT";
    return guideNumbers.map((number, index) => ({ number, label, status: index === 0 ? "Pendente" : "Auditada" }));
  }, [fallbackGuideDefinitions, items, variant]);
  const contentItems = items.length ? items : variant === "medications" ? medicationItems : variant === "opme" ? opmeItems : variant === "gases" ? gasItems : variant === "hemotherapy" ? hemotherapyItems : items;
  const guides = useMemo(() => guideDefinitions.map((guide, index) => {
    const guideItems = contentItems.filter((item, itemIndex) => item.guideNumber ? item.guideNumber === guide.number : itemIndex % guideDefinitions.length === index);
    const totals = calculateTotals(guideItems);
    return { ...guide, items: guideItems, currentValue: totals.total, auditedValue: totals.discount };
  }), [guideDefinitions, contentItems]);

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
    <section ref={proceduresRef} className="account-general account-procedures" aria-label={variant === "packages" ? "Pacotes da conta" : variant === "dailies" ? "Diárias da conta" : variant === "fees" ? "Taxas da conta" : variant === "materials" ? "Materiais da conta" : variant === "medications" ? "Medicamentos da conta" : variant === "opme" ? "OPME da conta" : variant === "gases" ? "Gases da conta" : variant === "hemotherapy" ? "Procedimentos hemoterápicos da conta" : "Procedimentos da conta"} onClick={() => setSelectedProcedure(null)}>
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
  if (variant === "materials" || variant === "medications" || variant === "opme" || variant === "gases" || variant === "hemotherapy") {
    return <div className="procedure-guide-details material-guide-details">
      <Detail label="Guia Operadora" value={guide.number} /><Detail label="Contratado" value={audit?.provider} /><Detail label="Hosp." value={audit?.provider} />
    </div>;
  }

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
  if (variant === "gases" || variant === "hemotherapy") {
    return <GasTable guideNumber={guideNumber} items={items} selectedProcedure={selectedProcedure} onSelect={onSelect} onScroll={onScroll} />;
  }

  if (variant === "materials" || variant === "medications" || variant === "opme") {
    return <MaterialTable guideNumber={guideNumber} items={items} selectedProcedure={selectedProcedure} onSelect={onSelect} onScroll={onScroll} label={variant === "medications" ? "Medicamentos" : variant === "opme" ? "OPME" : "Materiais"} showSubtotal={variant !== "opme"} />;
  }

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

function GasTable({ guideNumber, items, selectedProcedure, onSelect, onScroll }) {
  return <div className="account-guide-table-wrap procedure-table-scroll" onScroll={(event) => onScroll(event.currentTarget)}><table className="account-guide-table procedure-table gas-table">
    <thead><tr><th>Data</th><th>Alertas</th><th>Hora inicial</th><th>Hora final</th><th>Tabela</th><th>Código</th><th>Descrição</th><th>Vlr. vigente</th><th>Qtd. aut.</th><th>Qtd. cob.</th><th>Qtd. cont.</th><th>Vlr. total</th><th>Vlr. total glosa</th><th>Qtd. final</th><th>Vlr. final</th></tr></thead>
    <tbody>{items.map((item) => {
      const id = `${guideNumber}-${item.number}`;
      const finalValue = calculatePaidValue(item.currentValue, item.auditedValue);
      return <tr key={item.number} className={selectedProcedure === id ? "is-selected" : ""} onClick={(event) => { event.stopPropagation(); onSelect(id); }}><td>{item.date}</td><td className="material-alerts" /><td>{item.startTime}</td><td>{item.endTime}</td><td>{item.table}</td><td>{item.number}</td><td>{item.type}</td><td>{item.unitValue}</td><td>{item.authorizedQuantity}</td><td>{item.billedQuantity}</td><td>{item.contractedQuantity}</td><td>{item.currentValue}</td><td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>{item.auditedValue}</td><td>{item.finalQuantity}</td><td className="final-value">{finalValue}</td></tr>;
    })}</tbody>
  </table></div>;
}

function MaterialTable({ guideNumber, items, selectedProcedure, onSelect, onScroll, label, showSubtotal = true }) {
  return <div className="account-guide-table-wrap procedure-table-scroll" onScroll={(event) => onScroll(event.currentTarget)}><table className="account-guide-table procedure-table material-table">
    <thead><tr><th>Data</th><th>Alertas</th><th>Hora inicial</th><th>Hora final</th><th>Tabela</th><th>Código</th><th>Descrição</th><th>Un. medida</th><th>Vlr. vigente</th><th>Qtd. aut.</th><th>Qtd. cob.</th><th>Qtd. cont.</th><th>Vlr. total</th><th>Vlr. total glosa</th><th>Qtd. final</th><th>Vlr. final</th></tr></thead>
    <tbody>{items.length ? items.map((item, index) => {
      const id = `${guideNumber}-${item.number}`;
      const finalValue = calculatePaidValue(item.currentValue, item.auditedValue);
      return <tr key={item.number} className={selectedProcedure === id ? "is-selected" : ""} onClick={(event) => { event.stopPropagation(); onSelect(id); }}>
        <td>{item.date || (index === 0 ? "03/04" : "—")}</td><td className="material-alerts" /><td>{item.time || "08:00"}</td><td>—</td><td>{item.table || "TUSS"}</td><td>{item.number}</td><td>{item.type || "Material hospitalar"}</td><td>{item.unit || "UN"}</td><td>{item.unitValue || item.currentValue || "Informar Valor"}</td><td>{item.authorizedQuantity || 1}</td><td>{item.billedQuantity || 1}</td><td>{item.contractedQuantity || 1}</td><td>{item.currentValue || "Informar Valor"}</td><td className={isPositiveCurrency(item.auditedValue) ? "discount-value" : ""}>{item.auditedValue || "Informar Valor"}</td><td>{item.finalQuantity || 1}</td><td className="final-value">{finalValue}</td>
      </tr>;
    }) : <tr><td colSpan="16" className="empty-guide-cell">Nenhum {label.toLowerCase()} informado</td></tr>}</tbody>
    {showSubtotal && <tfoot><tr><th colSpan="12">Subtotais — {label}</th><th>{formatCurrency(sumField(items, "currentValue"))}</th><th className="discount-value">{formatCurrency(sumField(items, "auditedValue"))}</th><th /><th className="final-value">{formatCurrency(sumField(items, "currentValue") - sumField(items, "auditedValue"))}</th></tr></tfoot>}
  </table></div>;
}

function calculateTotals(items) {
  if (!items.length || items.some((item) => !item.currentValue || !item.auditedValue)) return { total: "Informar Valor", discount: "Informar Valor", final: "Informar Valor" };
  const total = items.reduce((sum, item) => sum + parseCurrency(item.currentValue), 0);
  const discount = items.reduce((sum, item) => sum + parseCurrency(item.auditedValue), 0);
  return { total: formatCurrency(total), discount: formatCurrency(discount), final: formatCurrency(total - discount) };
}
function calculatePaidValue(total, discount) { return !total || !discount ? "Informar Valor" : formatCurrency(parseCurrency(total) - parseCurrency(discount)); }
function sumField(items, field) { return items.reduce((sum, item) => sum + (item[field] ? parseCurrency(item[field]) : 0), 0); }
function parseCurrency(value) { return Number(value.replace("R$", "").replace(/\./g, "").replace(",", ".").trim()); }
function formatCurrency(value) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value); }
function isPositiveCurrency(value) { return value && parseCurrency(value) > 0; }
function statusClass(status) { return status === "Pendente" ? "pending" : status === "Crítica" ? "critical" : "audited"; }

export default AccountProcedures;
