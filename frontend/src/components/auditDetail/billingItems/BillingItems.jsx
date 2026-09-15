import { useEffect, useRef, useState } from "react";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import { useNavigate } from "react-router-dom";

import { isPositiveCurrency } from "../../../utils/currency";
import AuditTableFooter from "../../auditTable/auditTableFooter/AuditTableFooter";
import { BILLING_ITEMS_STATUS_LEGEND, getBillingItemsStatusLegend } from "./billingItemsStatusLegend";
import StatusLegend from "../../shared/StatusLegend/StatusLegend";

import "./BillingItems.css";

let interchangeReportWindow = null;

function BillingItems({ auditNumber, items, transactionId, beneficiaryCode, isRefreshing, onRefresh, error, isReadOnly = false }) {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const tableRef = useRef(null);
  const fixedScrollbarRef = useRef(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [scrollbar, setScrollbar] = useState({ visible: false, left: 0, right: 0, bottom: 0, contentWidth: 0 });

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedItems = items.slice(startIndex, startIndex + itemsPerPage);
  const selectedItemNumber = selectedItem?.transactionId === transactionId
    && items.some((item) => item.number === selectedItem.number)
    ? selectedItem.number
    : items[0]?.number ?? null;
  const selectedGuideNumber = items.find((item) => item.number === selectedItemNumber)?.guideSequence ?? null;
  const selectedProtocolNumber = items.find((item) => item.number === selectedItemNumber)?.protocolNumber ?? null;

  useEffect(() => {
    function updateScrollbar() {
      const container = containerRef.current;
      const table = tableRef.current;

      if (!container || !table) return;

      const rect = container.getBoundingClientRect();
      const footer = container
        .closest(".billing-items-card")
        ?.querySelector(".audit-table-footer");
      const footerRect = footer?.getBoundingClientRect();
      const firstRow = table.querySelector("tbody tr");
      const firstRowRect = firstRow?.getBoundingClientRect();
      const visible =
        container.scrollWidth > container.clientWidth &&
        firstRowRect &&
        firstRowRect.top >= 0 &&
        firstRowRect.bottom <= window.innerHeight;

      setScrollbar({
        visible,
        left: rect.left,
        right: Math.max(window.innerWidth - rect.right, 0),
        bottom: footerRect
          ? Math.max(window.innerHeight - footerRect.top, 0)
          : 0,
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
  }, [items]);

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

  function handleItemsPerPageChange(value) {
    setItemsPerPage(value);
    setCurrentPage(1);
  }

  function openInterchangeReport() {
    const params = new URLSearchParams();
    params.set("nr_seq_conta", selectedItemNumber);

    const query = params.toString();
    const reportUrl = `/audits/${auditNumber}/interchange-report${query ? `?${query}` : ""}`;
    if (interchangeReportWindow && !interchangeReportWindow.closed) {
      if (interchangeReportWindow.location.href !== new URL(reportUrl, window.location.origin).href) {
        interchangeReportWindow.location.href = reportUrl;
      }
      interchangeReportWindow.focus();
      return;
    }

    interchangeReportWindow = window.open(
      reportUrl,
      "interchange-report",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    interchangeReportWindow?.focus();
  }

  return (
    <section className="billing-items-card">
      <div className="billing-items-header">
        <h2>
          Itens faturados
          {transactionId && <span className="billing-items-transaction">Transação: {transactionId}</span>}
        </h2>

        <div className="billing-items-header-actions">
          <StatusLegend statuses={BILLING_ITEMS_STATUS_LEGEND} />
          <div className="billing-items-account-actions">
            <button
              type="button"
              title="Relatório de intercâmbio"
              onClick={openInterchangeReport}
              disabled={!selectedItemNumber}
            >
              Relatório de Intercâmbio
            </button>
            <button
              type="button"
              onClick={() => navigate(`/audits/${auditNumber}/messages?nr_seq_conta=${selectedItemNumber}`)}
              disabled={!selectedItemNumber}
            >
              Mensagens entre Operadoras
            </button>
            <button
              type="button"
              onClick={() => navigate(`/audits/${auditNumber}/internal-messages?nr_seq_conta=${selectedItemNumber}`)}
              disabled={!selectedItemNumber}
            >
              Mensagens internas
            </button>
            <button
              type="button"
              onClick={() => navigate(
                `/audits/${auditNumber}/history`,
                {
                  state: {
                    returnPath: `/audits/${auditNumber}`,
                    beneficiaryCode,
                  },
                },
              )}
              disabled={!selectedItemNumber}
            >
              Histórico
            </button>
            <button
              type="button"
              onClick={() => navigate(
                `/audits/${auditNumber}/audit`,
                { state: { accountNumber: selectedItemNumber, guideNumber: selectedGuideNumber, protocolNumber: selectedProtocolNumber } },
              )}
              disabled={!selectedItemNumber}
            >
              Auditar Conta
            </button>
          </div>
          <button
            type="button"
            className="refresh-button"
            onClick={onRefresh}
            disabled={isRefreshing || isReadOnly}
            title={isReadOnly ? getReadOnlyAuditMessage() : undefined}
          >
            {isReadOnly ? "Atualizar" : isRefreshing ? "Atualizando..." : "Atualizar"}
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="billing-items-table-container"
        onScroll={syncTableScroll}
      >
        <table ref={tableRef} className="billing-items-table">
          <thead>
            <tr>
              <th>Status</th>
              <th title="Número da conta">Conta</th>
              <th>Guia</th>
              <th>Protocolo</th>
              <th>Lote</th>
              <th>Tipo</th>
              <th>Prestador</th>
              <th title="Valor original">Vlr. original</th>
              <th title="Valor vigente">Vlr. vigente</th>
              <th title="Valor glosado">Vlr. glosado</th>
            </tr>
          </thead>

          <tbody>
            {error ? (
              <tr>
                <td colSpan="10" className="billing-items-feedback" role="alert">
                  {error}
                </td>
              </tr>
            ) : paginatedItems.map((item) => {
              const isSelected = item.number === selectedItemNumber;
              const analysisStatus = getBillingItemsStatusLegend(item.statusLegend);

              return (
              <tr
                key={item.number}
                className={`billing-items-row${isSelected ? " is-selected" : ""}`}
                onClick={() => setSelectedItem({ transactionId, number: item.number })}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedItem({ transactionId, number: item.number });
                  }
                }}
                tabIndex={0}
                aria-selected={isSelected}
              >
                <td className="account-status-cell">
                  {analysisStatus && <span
                    className="account-status-indicator"
                    style={{ "--status-color": analysisStatus.color }}
                    title={analysisStatus.label}
                    aria-label={analysisStatus.label}
                  />}
                </td>
                <td>{item.number}</td>
                <td>{item.guideNumber || "—"}</td>
                <td>{item.protocolNumber || "—"}</td>
                <td>{item.batch}</td>
                <td>{item.type}</td>
                <td>{item.provider}</td>
                <td>{item.originalValue}</td>
                <td>{item.currentValue}</td>

                <td
                  className={
                    isPositiveCurrency(item.auditedValue)
                      ? "discount-value"
                      : ""
                  }
                >
                  {item.auditedValue}
                </td>

              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AuditTableFooter
        total={items.length}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        onItemsPerPageChange={handleItemsPerPageChange}
      />

      {scrollbar.visible && (
        <div
          ref={fixedScrollbarRef}
          className="billing-items-fixed-scrollbar"
          style={{
            left: scrollbar.left,
            right: scrollbar.right,
            bottom: scrollbar.bottom,
          }}
          onScroll={syncFixedScrollbar}
          aria-label="Rolagem horizontal dos itens faturados"
          tabIndex={0}
        >
          <div style={{ width: scrollbar.contentWidth }} />
        </div>
      )}
    </section>
  );
}

export default BillingItems;
