import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  AUTHENTICATED_PROFILE_CHANGED_EVENT,
  useAuthenticatedSessionValue,
} from "../../../../utils/authenticatedSession";
import { useInternalAuditMessagePendingCount } from "../../../../hooks/useInternalAuditMessagePendingCount";
import { getReadOnlyAuditMessage } from "../../../../utils/auditEditability";
import { hasManagementRole } from "../../../../utils/auditorRoleAccess";
import AuditTableFooter from "../../../auditTable/auditTableFooter/AuditTableFooter";
import StatusLegend from "../../../shared/StatusLegend/StatusLegend";
import { useAuditAnalysisTimingContext } from "../../analysisTiming/useAuditAnalysisTimingContext";
import BillingItemsTable from "./BillingItemsTable";
import AuditGroupDetailsDialog from "../details/AuditGroupDetailsDialog";
import AuditOccurrencesDialog from "../../../auditAccount/occurrences/AuditOccurrencesDialog";
import ItemOpinionsDialog from "../../../auditAccount/occurrences/ItemOpinionsDialog";
import { BILLING_ITEMS_STATUS_LEGEND } from "./status/billingItemsStatusLegend";
import { useBillingItemsPreferences } from "./preferences/useBillingItemsPreferences";
import { useBillingItemsTable } from "./useBillingItemsTable";
import "./BillingItems.css";

function BillingItems({
  auditNumber,
  items,
  preferredAccountNumbers = [],
  transactionId,
  beneficiaryCode,
  isRefreshing,
  onRefresh,
  error,
  isReadOnly = false,
  showAccessData = false,
  onShowAccessData,
}) {
  const navigate = useNavigate();
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const profileRoleName = useAuthenticatedSessionValue("profileRoleName", "");
  const canViewGroupDetails = hasManagementRole(profileRole, profileRoleName);
  const [isGroupDetailsOpen, setIsGroupDetailsOpen] = useState(false);
  const [occurrenceAccount, setOccurrenceAccount] = useState(null);
  const [opinionAccountNumber, setOpinionAccountNumber] = useState(null);
  const columnPreference = useBillingItemsPreferences();
  const table = useBillingItemsTable(items, auditNumber, columnPreference, preferredAccountNumbers);
  const { pendingCount: pendingMessageCount, receivedCount: receivedMessageCount } =
    useInternalAuditMessagePendingCount(auditNumber);
  const pendingMessageText =
    pendingMessageCount === 1 ? "1 pendência" : `${pendingMessageCount} pendências`;
  const allReceivedMessagesRead = pendingMessageCount === 0 && receivedMessageCount > 0;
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

  useEffect(() => {
    const closeOnProfileChange = () => {
      setIsGroupDetailsOpen(false);
      setOccurrenceAccount(null);
      setOpinionAccountNumber(null);
    };
    window.addEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, closeOnProfileChange);
    return () =>
      window.removeEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, closeOnProfileChange);
  }, []);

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
              aria-label={
                pendingMessageCount > 0
                  ? `Mensagens, ${pendingMessageText}`
                  : allReceivedMessagesRead
                    ? "Mensagens, todas recebidas lidas"
                    : undefined
              }
              title={
                allReceivedMessagesRead ? "Todas as mensagens recebidas foram lidas" : undefined
              }
              onClick={() => navigate(`/analyses/${auditNumber}/internal-messages`)}
            >
              <span>Mensagens</span>
              {pendingMessageCount > 0 && (
                <span
                  className="billing-items-message-badge billing-items-message-badge-pending"
                  aria-hidden="true"
                >
                  {pendingMessageCount > 99 ? "99+" : pendingMessageCount}
                </span>
              )}
              {allReceivedMessagesRead && (
                <span
                  className="billing-items-message-badge billing-items-message-badge-read-all"
                  aria-hidden="true"
                >
                  ✓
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
              {columnPreference.isRestoring ? "Restaurando colunas..." : "Restaurar Padrão Colunas"}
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
      {preferredAccountNumbers.length > 1 && (
        <p className="billing-items-guide-selection-notice" role="status">
          A guia selecionada possui mais de uma conta. Selecione a conta que deseja auditar.
        </p>
      )}
      {columnPreference.error && (
        <p className="billing-items-preference-error" role="alert">
          {columnPreference.error}
        </p>
      )}
      <BillingItemsTable
        table={tableWithPreference}
        error={error}
        auditNumber={auditNumber}
        onOpenOccurrences={setOccurrenceAccount}
        onOpenAccountOpinions={setOpinionAccountNumber}
      />
      <AuditTableFooter
        total={items.length}
        currentPage={table.currentPage}
        itemsPerPage={table.itemsPerPage}
        onPageChange={table.setCurrentPage}
        onItemsPerPageChange={table.setItemsPerPage}
        analysisTiming={analysisTiming}
        showGroupDetails={canViewGroupDetails}
        onShowGroupDetails={() => setIsGroupDetailsOpen(true)}
        showAccessData={showAccessData}
        onShowAccessData={onShowAccessData}
      />
      {canViewGroupDetails && isGroupDetailsOpen && (
        <AuditGroupDetailsDialog
          key={auditNumber}
          auditNumber={auditNumber}
          onClose={() => setIsGroupDetailsOpen(false)}
        />
      )}
      {occurrenceAccount && (
        <AuditOccurrencesDialog
          scope="account"
          auditNumber={auditNumber}
          accountNumber={occurrenceAccount.number}
          transactionId={transactionId}
          isReadOnly={isReadOnly}
          onClose={() => setOccurrenceAccount(null)}
        />
      )}
      {opinionAccountNumber && (
        <ItemOpinionsDialog
          auditNumber={auditNumber}
          accountNumber={opinionAccountNumber}
          scope="account"
          onClose={() => setOpinionAccountNumber(null)}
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

export default BillingItems;
