import { useEffect, useRef, useState } from "react";
import { AUDIT_STATUS_BY_VALUE } from "../../../constants/auditStatuses";
import { formatCurrency, isPositiveCurrency } from "../../../utils/currency";

import "./AuditTableData.css";

function AuditTableData({
  audits,
  selectedAuditNumber,
  onAuditSelect,
  onAuditDoubleClick,
  interactive = true,
}) {
  const containerRef = useRef(null);
  const tableRef = useRef(null);
  const fixedScrollbarRef = useRef(null);
  const [scrollbar, setScrollbar] = useState({
    visible: false,
    left: 0,
    right: 0,
    bottom: 0,
    contentWidth: 0,
  });

  useEffect(() => {
    function updateScrollbar() {
      const container = containerRef.current;
      const table = tableRef.current;

      if (!container || !table) return;

      const rect = container.getBoundingClientRect();
      const footer = container.closest(".audit-table-data")?.querySelector(".audit-table-footer");
      const footerRect = footer?.getBoundingClientRect();
      const visible =
        container.scrollWidth > container.clientWidth &&
        rect.top < window.innerHeight &&
        rect.bottom > 0;

      setScrollbar({
        visible,
        left: rect.left,
        right: Math.max(window.innerWidth - rect.right, 0),
        bottom: footerRect ? Math.max(window.innerHeight - footerRect.top, 0) : 0,
        contentWidth: table.scrollWidth,
      });
    }

    updateScrollbar();

    const resizeObserver = new ResizeObserver(updateScrollbar);
    resizeObserver.observe(containerRef.current);
    window.addEventListener("resize", updateScrollbar);
    window.addEventListener("scroll", updateScrollbar, true);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateScrollbar);
      window.removeEventListener("scroll", updateScrollbar, true);
    };
  }, [audits]);

  function syncTableScroll(event) {
    if (fixedScrollbarRef.current) {
      fixedScrollbarRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  }

  function syncFixedScrollbar(event) {
    if (containerRef.current) {
      containerRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  }

  return (
    <>
      <div ref={containerRef} className="audit-table-container" onScroll={syncTableScroll}>
        <table ref={tableRef} className="audit-table">
          <thead>
            <tr>
              <th title="Situação da auditoria">Status</th>
              <th title="Número da auditoria">Número</th>
              <th title="Responsável pela auditoria">Responsável</th>
              <th title="Número do lote">Lote</th>
              <th title="Protocolo do lote">Protocolo do lote</th>
              <th title="Número da guia da operadora">Nº guia (operadora)</th>
              <th title="Tipo da conta">Tipo da conta</th>
              <th title="Tipo da guia">Tipo da guia</th>
              <th className="group-column" title="Grupo responsável">
                Grupo responsável
              </th>
              <th className="provider-column" title="Prestador">
                Prestador
              </th>
              <th title="Beneficiário">Beneficiário</th>
              <th title="Número da carteirinha do beneficiário">Nº carteirinha</th>
              <th title="Data de recebimento">Dt. recebimento</th>
              <th title="Data de início">Dt. início</th>
              <th title="Data de liberação">Dt. liberação</th>
              <th title="Valor apresentado">Vl. apresentado</th>
              <th title="Valor calculado">Vl. calculado</th>
              <th title="Valor de glosa">Vl. glosa</th>
              <th title="Valor liberado">Vl. liberado</th>
              <th title="Prioridade">Prioridade</th>
              <th title="Categoria">Categoria</th>
              <th title="Origem da análise">Origem da análise</th>
            </tr>
          </thead>

          <tbody>
            {audits.map((audit) => {
              const isSelected = audit.nrSeqAnalise === selectedAuditNumber;

              return (
                <tr
                  key={audit.nrSeqAnalise}
                  className={`audit-table-row${isSelected ? " is-selected" : ""}`}
                  onClick={() => onAuditSelect(audit)}
                  onDoubleClick={() => interactive && onAuditDoubleClick(audit)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onAuditSelect(audit);
                    }
                  }}
                  tabIndex={0}
                  aria-selected={isSelected}
                  title={interactive ? `Abrir auditoria ${audit.nrSeqAnalise}` : undefined}
                >
                  <td className="audit-status-cell">
                    <StatusIndicator status={audit.status} />
                  </td>
                  <td>{audit.nrSeqAnalise}</td>
                  <td>{audit.responsible}</td>
                  <td>{audit.batch}</td>
                  <td>{audit.protocol}</td>
                  <td>{audit.operatorGuide}</td>
                  <td>{audit.accountType}</td>
                  <td>{audit.type}</td>
                  <td className="group-column" title={audit.group || undefined}>
                    <span className="group-value">{audit.group}</span>
                  </td>
                  <td className="provider-column" title={audit.provider || undefined}>
                    <span className="provider-value">{audit.provider}</span>
                  </td>
                  <td>{audit.beneficiary}</td>
                  <td>{audit.cardNumber || "—"}</td>
                  <td>{audit.receivedDate}</td>
                  <td>{audit.startDate}</td>
                  <td>{audit.endDate}</td>
                  <td className="financial-cell">
                    <CurrencyValue value={audit.presentedValue} />
                  </td>
                  <td className="financial-cell">
                    <CurrencyValue value={audit.calculatedValue} />
                  </td>
                  <td className="financial-cell">
                    <CurrencyValue
                      value={audit.discountedValue}
                      variant={isPositiveCurrency(audit.discountedValue) ? "discount" : ""}
                    />
                  </td>
                  <td className="financial-cell">
                    <CurrencyValue value={audit.releasedValue} variant="final" />
                  </td>
                  <td>
                    <span className={`priority-badge priority-${toClassName(audit.priority)}`}>
                      {audit.priority}
                    </span>
                  </td>
                  <td>{audit.category}</td>
                  <td>{audit.analysisOrigin}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {audits.length > 0 && scrollbar.visible && (
        <div
          ref={fixedScrollbarRef}
          className="audit-table-fixed-scrollbar"
          style={{
            left: scrollbar.left,
            right: scrollbar.right,
            bottom: scrollbar.bottom,
          }}
          onScroll={syncFixedScrollbar}
          aria-label="Rolagem horizontal da tabela"
          tabIndex={0}
        >
          <div style={{ width: scrollbar.contentWidth }} />
        </div>
      )}
    </>
  );
}

function CurrencyValue({ value, variant = "" }) {
  const amount = formatCurrency(value).replace("R$", "").trim();

  return (
    <span className={`currency-value ${variant}`}>
      <span>R$</span>
      <strong>{amount}</strong>
    </span>
  );
}

function StatusIndicator({ status }) {
  const statusDefinition = AUDIT_STATUS_BY_VALUE[status];
  const color = statusDefinition?.color || "#a4a4a4";

  return (
    <span
      className="audit-status-indicator"
      style={{ "--status-color": color }}
      title={status || "Não informado"}
      aria-label={status || "Não informado"}
    />
  );
}

function toClassName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

export default AuditTableData;
