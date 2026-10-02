import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AUTHENTICATED_PROFILE_CHANGED_EVENT } from "../../../utils/authenticatedSession";
import { useInternalAuditMessagePendingCount } from "../../../hooks/useInternalAuditMessagePendingCount";
import { getReadOnlyAuditMessage } from "../../../utils/auditEditability";
import AuditTableFooter from "../../auditTable/auditTableFooter/AuditTableFooter";
import StatusLegend from "../../shared/StatusLegend/StatusLegend";
import { useAuditAnalysisTimingContext } from "../useAuditAnalysisTimingContext";
import BillingItemsTable from "./BillingItemsTable";
import AuditGroupDetailsDialog from "./AuditGroupDetailsDialog";
import { BILLING_ITEMS_STATUS_LEGEND } from "./billingItemsStatusLegend";
import { useBillingItemsPreferences } from "./useBillingItemsPreferences";
import { useBillingItemsTable } from "./useBillingItemsTable";
import "./BillingItems.css";

let interchangeReportWindow = null;

function BillingItems({
  auditNumber,
  beneficiaryType,
  items,
  transactionId,
  beneficiaryCode,
  isRefreshing,
  onRefresh,
  error,
  isReadOnly = false,
}) {
  const navigate = useNavigate();
  const [canViewGroupDetails, setCanViewGroupDetails] = useState(isManagementProfile);
  const [isGroupDetailsOpen, setIsGroupDetailsOpen] = useState(false);
  const columnPreference = useBillingItemsPreferences(auditNumber);
  const table = useBillingItemsTable(items, auditNumber, columnPreference);
  const { pendingCount: pendingMessageCount } = useInternalAuditMessagePendingCount(auditNumber);
  const pendingMessageText =
    pendingMessageCount === 1 ? "1 pendência" : `${pendingMessageCount} pendências`;
  const tableWithPreference = {
    ...table,
    columnOrder: columnPreference.columnOrder,
    columnWidths: columnPreference.columnWidths,
    setColumnOrder: columnPreference.setColumnOrder,
    setColumnWidth: columnPreference.setColumnWidth,
    preferencesDisabled:
      !columnPreference.ready || !columnPreference.canPersist || columnPreference.isRestoring,
  };
  const analysisTiming = useAuditAnalysisTimingContext();
  const { setFixedScrollbarRef, scrollbar } = table;
  const disabled = !table.selectedItemNumber;
  const isInterchangeAnalysis = beneficiaryType === "interchange";

  useEffect(() => {
    function updateManagementProfile() {
      const hasManagementProfile = isManagementProfile();
      setCanViewGroupDetails(hasManagementProfile);
      if (!hasManagementProfile) setIsGroupDetailsOpen(false);
    }

    window.addEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, updateManagementProfile);
    return () =>
      window.removeEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, updateManagementProfile);
  }, []);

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
            {isInterchangeAnalysis && (
              <button
                type="button"
                title="Relatório de intercâmbio"
                onClick={openInterchangeReport}
                disabled={disabled}
              >
                Relatório de Intercâmbio
              </button>
            )}
            <button
              type="button"
              aria-label={pendingMessageCount > 0 ? `Mensagens, ${pendingMessageText}` : undefined}
              onClick={() => navigate(`/analyses/${auditNumber}/internal-messages`)}
            >
              <span>Mensagens</span>
              {pendingMessageCount > 0 && (
                <span className="billing-items-message-pending-count" aria-hidden="true">
                  {pendingMessageCount > 99 ? "99+" : pendingMessageCount}
                </span>
              )}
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
            <button
              type="button"
              onClick={columnPreference.restoreDefaults}
              disabled={
                !columnPreference.ready ||
                !columnPreference.canPersist ||
                columnPreference.isRestoring
              }
              title="Descarta as preferências salvas e restaura ordem, larguras e ordenação padrão"
            >
              {columnPreference.isRestoring ? "Restaurando..." : "Restaurar padrão"}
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
      {columnPreference.error && (
        <p className="billing-items-preference-error" role="alert">
          {columnPreference.error}
        </p>
      )}
      <BillingItemsTable table={tableWithPreference} error={error} />
      <AuditTableFooter
        total={items.length}
        currentPage={table.currentPage}
        itemsPerPage={table.itemsPerPage}
        onPageChange={table.setCurrentPage}
        onItemsPerPageChange={table.setItemsPerPage}
        analysisTiming={analysisTiming}
        showGroupDetails={canViewGroupDetails}
        onShowGroupDetails={() => setIsGroupDetailsOpen(true)}
      />
      {canViewGroupDetails && isGroupDetailsOpen && (
        <AuditGroupDetailsDialog
          key={auditNumber}
          auditNumber={auditNumber}
          onClose={() => setIsGroupDetailsOpen(false)}
        />
      )}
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

function isManagementProfile() {
  return sessionStorage.getItem("profileRoleName") === "Gestão";
}

export default BillingItems;
