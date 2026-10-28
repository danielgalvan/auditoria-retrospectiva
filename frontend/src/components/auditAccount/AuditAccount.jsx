import { useCallback, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssuesPanel from "./pendingIssues/PendingIssuesPanel";
import AuditOccurrencesDialog from "./occurrences/AuditOccurrencesDialog";
import ItemOpinionsDialog from "./occurrences/ItemOpinionsDialog";
import { ItemOpinionsActionsProvider } from "./occurrences/ItemOpinionsActionsContext";
import ItemHistoryDialog from "./occurrences/ItemHistoryDialog";
import { ItemHistoryActionsProvider } from "./occurrences/ItemHistoryActionsContext";
import AuditProtocolItemDialog from "./occurrences/AuditProtocolItemDialog";
import AuditOccurrenceProtocolsProvider from "./occurrences/AuditOccurrenceProtocolsProvider";
import { useAuditOccurrenceProtocols } from "./occurrences/useAuditOccurrenceProtocols";
import PendingIssueManagerDialog from "./pendingIssues/PendingIssueManagerDialog";
import { PendingIssueActionsProvider } from "./pendingIssues/PendingIssueActionsContext";
import { useAuditPendingIssues } from "./pendingIssues/useAuditPendingIssues";
import AccountActions from "./actions/AccountActions";
import ItemDiscountDialog from "./actions/discounts/item/ItemDiscountDialog";
import { useAuditAccountItemActions } from "./actions/discounts/useAuditAccountItemActions";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { useBillingItemBatchJobs } from "../../contexts/useBillingItemBatchJobs";
import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import {
  getResponsibleAccessDecision,
  getStartAnalysisDecision,
} from "../../utils/auditEditability";
import { getAccountReferences } from "./checklist/billingItemSelectors";
import AuditAccountTabContent from "./AuditAccountTabContent";
import { useAuditAccountData } from "./data/useAuditAccountData";
import { useItemDiscounts } from "./actions/discounts/item/useItemDiscounts";
import { useAuditAccountDetails } from "./data/useAuditAccountDetails";
import { useAuditItemChecklist } from "./checklist/useAuditItemChecklist";
import { useBulkBillingItemSelection } from "./selection/useBulkBillingItemSelection";
import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [activeTab, setActiveTab] = useState("Conta geral");
  const {
    selectedItems: selectedBulkItems,
    itemsToDiscount: selectedItemsToDiscount,
    itemsToRevert: selectedItemsToRevert,
    toggleItem: handleToggleBulkItem,
    unselectItem: unselectBulkItem,
    unselectItems: unselectBulkItems,
    clearSelection: clearSelectedBulkItems,
  } = useBulkBillingItemSelection(auditNumber);
  const { isDetailsExpanded, toggleDetails, collapseDetails } = useAuditAccountDetails();
  const [occurrenceDialogItem, setOccurrenceDialogItem] = useState(null);
  const [itemOpinionsDialogItem, setItemOpinionsDialogItem] = useState(null);
  const [itemHistoryDialogItem, setItemHistoryDialogItem] = useState(null);
  const [protocolDialogSelection, setProtocolDialogSelection] = useState(null);
  const [pendingIssueDialogItem, setPendingIssueDialogItem] = useState(null);
  const [pendingIssueTarget, setPendingIssueTarget] = useState(null);
  const editability = useAuditEditability(auditNumber);
  const {
    jobs: billingBatchJobs,
    activeJobForAudit,
    activeAuditLock,
    isAuditLockLoading,
  } = useBillingItemBatchJobs();
  const { defaultReleaseMotiveId } = useInterfaceConfiguration();
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const isReadOnly =
    editability.isReadOnly ||
    Boolean(activeJobForAudit || activeAuditLock || isAuditLockLoading) ||
    profileRole === "V" ||
    getResponsibleAccessDecision(auditNumber) === "view" ||
    getStartAnalysisDecision(auditNumber) === "declined";
  const accountData = useAuditAccountData(auditNumber, location.state);
  const { protocols: occurrenceProtocols, refreshProtocols: refreshOccurrenceProtocols } =
    useAuditOccurrenceProtocols(auditNumber);
  const pendingIssues = useAuditPendingIssues(auditNumber);
  const itemChecklist = useAuditItemChecklist(auditNumber, accountData.billingTransactionId);
  const discounts = useItemDiscounts(isReadOnly);
  const {
    accountNumber,
    audit,
    billingGeneralItems,
    billingHeader,
    billingItems,
    billingTransactionId,
    isRefreshing,
    loadError,
    refreshAudit,
  } = accountData;
  const handleRefresh = useCallback(() => {
    refreshAudit();
    void refreshOccurrenceProtocols();
  }, [refreshAudit, refreshOccurrenceProtocols]);
  const {
    isTotalDiscounted,
    itemDiscounts,
    selectedDiscountItem,
    setSelectedDiscountItem,
    totalDiscountDetails,
  } = discounts;
  const {
    handleBulkItemDiscount,
    handleBulkItemRelease,
    handleBulkItemReversal,
    handleDiscountItemAction,
    handleItemDiscount,
    handleTotalDiscount,
    handleTotalDiscountReversal,
    isSavingItemGlosa,
    itemGlosaError,
  } = useAuditAccountItemActions({
    auditNumber,
    billingBatchJobs,
    billingGeneralItems,
    billingTransactionId,
    defaultReleaseMotiveId,
    discounts,
    isReadOnly,
    itemChecklist,
    refreshAudit,
    selectedItemsToDiscount,
    selectedItemsToRevert,
    selectedDiscountItem,
    setSelectedDiscountItem,
    unselectBulkItem,
    unselectBulkItems,
  });
  const { guideNumber, protocolNumber } = getAccountReferences(
    billingItems,
    accountNumber,
    location.state,
  );
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(null);
    setItemHistoryDialogItem(null);
    setProtocolDialogSelection(null);
    setPendingIssueTarget(null);
  };

  const handleOpenPendingIssues = (item) => {
    setOccurrenceDialogItem(null);
    setProtocolDialogSelection(null);
    setPendingIssueDialogItem(item);
  };

  const handleOpenProtocol = useCallback((item, protocols) => {
    setOccurrenceDialogItem(null);
    setProtocolDialogSelection({ item, protocols });
  }, []);

  const handleOpenItemOpinions = useCallback((item) => {
    setOccurrenceDialogItem(null);
    setProtocolDialogSelection(null);
    setItemOpinionsDialogItem(item);
  }, []);

  const handleOpenItemHistory = useCallback((item) => {
    setOccurrenceDialogItem(null);
    setProtocolDialogSelection(null);
    setItemOpinionsDialogItem(null);
    setItemHistoryDialogItem(item);
  }, []);

  const handleSelectPendingIssue = (issue) => {
    setPendingIssueDialogItem(null);
    setActiveTab("Conta geral");
    setPendingIssueTarget(issue);
    collapseDetails();
  };

  return (
    <div
      className={`audit-account${isReadOnly ? " is-read-only" : ""}${
        isDetailsExpanded ? " has-expanded-details" : ""
      }`}
    >
      <AccountHeader
        auditNumber={auditNumber}
        audit={audit}
        guideNumber={guideNumber}
        protocolNumber={protocolNumber}
        onBack={() => navigate(`/audits/${auditNumber}`)}
        isReadOnly={isReadOnly}
        isDetailsExpanded={isDetailsExpanded}
        onToggleDetails={toggleDetails}
      />

      {isDetailsExpanded && (
        <div id="audit-account-details" className="audit-account-content">
          <section className="audit-account-main">
            <AccountData audit={audit} isReadOnly={isReadOnly} />
          </section>

          <PendingIssuesPanel
            issues={pendingIssues.items}
            items={billingGeneralItems}
            isLoading={pendingIssues.isLoading}
            error={pendingIssues.error}
            onSelectIssue={handleSelectPendingIssue}
          />
        </div>
      )}

      <AccountActions
        auditNumber={auditNumber}
        beneficiaryType={audit?.beneficiaryType}
        isRefreshing={isRefreshing}
        onRefresh={handleRefresh}
        onFinalized={() => navigate("/")}
        editability={{ ...editability, isReadOnly }}
        isTotalDiscounted={isTotalDiscounted}
        totalDiscountDetails={totalDiscountDetails}
        isReadOnly={isReadOnly}
        onApplyTotalDiscount={handleTotalDiscount}
        onRevertTotalDiscount={handleTotalDiscountReversal}
        selectedBulkItemCount={selectedItemsToDiscount.length}
        revertibleBulkItemCount={selectedItemsToRevert.length}
        onApplySelectedItemDiscount={handleBulkItemDiscount}
        onReleaseSelectedItemDecision={handleBulkItemRelease}
        onRevertSelectedItemDiscount={handleBulkItemReversal}
        onClearSelectedBulkItems={clearSelectedBulkItems}
        itemChecklist={itemChecklist}
        isBulkItemActionSaving={isSavingItemGlosa}
      />

      <AccountTabs activeTab={activeTab} onTabChange={handleTabChange} />

      {loadError && (
        <p className="audit-account-load-error" role="alert">
          {loadError}
        </p>
      )}
      {itemGlosaError && !selectedDiscountItem && (
        <p className="audit-account-load-error" role="alert">
          {itemGlosaError}
        </p>
      )}

      <PendingIssueActionsProvider
        value={{ counts: pendingIssues.counts, onOpenPendingIssues: handleOpenPendingIssues }}
      >
        <AuditOccurrenceProtocolsProvider
          protocols={occurrenceProtocols}
          onOpenProtocol={handleOpenProtocol}
        >
          <ItemOpinionsActionsProvider value={{ onOpenItemOpinions: handleOpenItemOpinions }}>
            <ItemHistoryActionsProvider value={{ onOpenItemHistory: handleOpenItemHistory }}>
              <AuditAccountTabContent
                key={auditNumber}
                activeTab={activeTab}
                audit={audit}
                auditNumber={auditNumber}
                accountNumber={accountNumber}
                billingGeneralItems={billingGeneralItems}
                billingHeader={billingHeader}
                billingItems={billingItems}
                billingTransactionId={billingTransactionId}
                isReadOnly={isReadOnly}
                isTotalDiscounted={isTotalDiscounted}
                onRefreshAudit={refreshAudit}
                itemDiscounts={itemDiscounts}
                selectedBulkItems={selectedBulkItems}
                onToggleBulkItem={handleToggleBulkItem}
                onDiscountItemAction={handleDiscountItemAction}
                onOpenOccurrences={setOccurrenceDialogItem}
                pendingIssueTarget={pendingIssueTarget}
                onPendingIssueNavigationHandled={() => setPendingIssueTarget(null)}
                itemChecklist={itemChecklist}
              />
            </ItemHistoryActionsProvider>
          </ItemOpinionsActionsProvider>
        </AuditOccurrenceProtocolsProvider>
      </PendingIssueActionsProvider>

      {occurrenceDialogItem && (
        <AuditOccurrencesDialog
          scope="item"
          auditNumber={auditNumber}
          accountNumber={accountNumber}
          transactionId={billingTransactionId}
          item={occurrenceDialogItem}
          isReadOnly={isReadOnly}
          onClose={() => setOccurrenceDialogItem(null)}
        />
      )}

      {protocolDialogSelection && (
        <AuditProtocolItemDialog
          item={protocolDialogSelection.item}
          protocols={protocolDialogSelection.protocols}
          onClose={() => setProtocolDialogSelection(null)}
        />
      )}

      {itemOpinionsDialogItem && (
        <ItemOpinionsDialog
          auditNumber={auditNumber}
          item={itemOpinionsDialogItem}
          onClose={() => setItemOpinionsDialogItem(null)}
        />
      )}

      {itemHistoryDialogItem && (
        <ItemHistoryDialog
          auditNumber={auditNumber}
          item={itemHistoryDialogItem}
          onClose={() => setItemHistoryDialogItem(null)}
        />
      )}

      {pendingIssueDialogItem && (
        <PendingIssueManagerDialog
          auditNumber={auditNumber}
          item={pendingIssueDialogItem}
          issues={pendingIssues.items}
          isFinalized={pendingIssues.isFinalized}
          isReadOnly={isReadOnly}
          onClose={() => setPendingIssueDialogItem(null)}
          onChanged={pendingIssues.refresh}
        />
      )}

      {selectedDiscountItem && (
        <ItemDiscountDialog
          key={selectedDiscountItem.id}
          auditNumber={auditNumber}
          transactionId={billingTransactionId}
          item={selectedDiscountItem}
          onClose={() => setSelectedDiscountItem(null)}
          onConfirm={handleItemDiscount}
          isSaving={isSavingItemGlosa}
          submitError={itemGlosaError}
        />
      )}
    </div>
  );
}

export default AuditAccount;
