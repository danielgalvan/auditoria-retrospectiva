import { useNavigate } from "react-router-dom";

import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import AuditTableFooter from "../../auditTable/auditTableFooter/AuditTableFooter";
import StatusLegend from "../../shared/StatusLegend/StatusLegend";
import { useAuditAnalysisTimingContext } from "../useAuditAnalysisTimingContext";
import BillingItemsTable from "./BillingItemsTable";
import { BILLING_ITEMS_STATUS_LEGEND } from "./billingItemsStatusLegend";
import { useBillingItemsTable } from "./useBillingItemsTable";
import "./BillingItems.css";

let interchangeReportWindow = null;

function BillingItems({
  auditNumber,
  items,
  transactionId,
  beneficiaryCode,
  isRefreshing,
  onRefresh,
  error,
  isReadOnly = false,
}) {
  const navigate = useNavigate();
  const table = useBillingItemsTable(items, auditNumber);
  const analysisTiming = useAuditAnalysisTimingContext();
  const { setFixedScrollbarRef, scrollbar } = table;
  const disabled = !table.selectedItemNumber;

  function openInterchangeReport() {
    const url = `/audits/${auditNumber}/interchange-report?nr_seq_conta=${table.selectedItemNumber}`;
    if (interchangeReportWindow && !interchangeReportWindow.closed) {
      if (interchangeReportWindow.location.href !== new URL(url, window.location.origin).href)
        interchangeReportWindow.location.href = url;
      interchangeReportWindow.focus();
      return;
    }
    interchangeReportWindow = window.open(
      url,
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
          {transactionId && (
            <span className="billing-items-transaction">Transação: {transactionId}</span>
          )}
        </h2>
        <div className="billing-items-header-actions">
          <StatusLegend statuses={BILLING_ITEMS_STATUS_LEGEND} />
          <div className="billing-items-account-actions">
            <button
              type="button"
              title="Relatório de intercâmbio"
              onClick={openInterchangeReport}
              disabled={disabled}
            >
              Relatório de Intercâmbio
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(`/audits/${auditNumber}/messages?nr_seq_conta=${table.selectedItemNumber}`)
              }
              disabled={disabled}
            >
              Mensagens entre Operadoras
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/audits/${auditNumber}/internal-messages?nr_seq_conta=${table.selectedItemNumber}`,
                )
              }
              disabled={disabled}
            >
              Mensagens internas
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(`/audits/${auditNumber}/history`, {
                  state: { returnPath: `/audits/${auditNumber}`, beneficiaryCode },
                })
              }
              disabled={disabled}
            >
              Histórico
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(`/audits/${auditNumber}/audit`, {
                  state: {
                    accountNumber: table.selectedItemNumber,
                    guideNumber: table.selectedGuideNumber,
                    protocolNumber: table.selectedProtocolNumber,
                  },
                })
              }
              disabled={disabled}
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
      <BillingItemsTable table={table} error={error} />
      <AuditTableFooter
        total={items.length}
        currentPage={table.currentPage}
        itemsPerPage={table.itemsPerPage}
        onPageChange={table.setCurrentPage}
        onItemsPerPageChange={table.setItemsPerPage}
        analysisTiming={analysisTiming}
      />
      {scrollbar.visible && (
        <div
          ref={setFixedScrollbarRef}
          className="billing-items-fixed-scrollbar"
          style={{ left: scrollbar.left, right: scrollbar.right, bottom: scrollbar.bottom }}
          onScroll={table.syncFixedScrollbar}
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
