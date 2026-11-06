import { useCallback, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { useAuditEditability } from "../../hooks/useAuditEditability";
import { useBillingItemBatchJobs } from "../../contexts/useBillingItemBatchJobs";
import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import {
  getResponsibleAccessDecision,
  getStartAnalysisDecision,
} from "../../utils/auditEditability";
import { getAccountReferences } from "./checklist/billingItemSelectors";
import { getBillingItemsForDecision } from "./actions/discounts/billingItemDecisionUtils";
import { useAuditAccountData } from "./data/useAuditAccountData";
import { useAuditOccurrenceProtocols } from "./occurrences/useAuditOccurrenceProtocols";
import { useAuditPendingIssues } from "./pendingIssues/useAuditPendingIssues";
import { useAuditAccountItemActions } from "./actions/discounts/useAuditAccountItemActions";
import { useItemDiscounts } from "./actions/discounts/item/useItemDiscounts";
import { useAuditAccountDetails } from "./data/useAuditAccountDetails";
import { useAuditItemChecklist } from "./checklist/useAuditItemChecklist";
import { useBulkBillingItemSelection } from "./selection/useBulkBillingItemSelection";
import { openAuditProtocolItemWindow } from "./occurrences/auditProtocolItemWindow";
import { AUDIT_LIST_REFRESH_STATE_KEY } from "../../services/audit/listing/auditSelectionService";

function useAuditAccountController() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [activeTab, setActiveTab] = useState("Conta geral");
  const [occurrenceDialogItem, setOccurrenceDialogItem] = useState(null);
  const [itemOpinionsDialogItem, setItemOpinionsDialogItem] = useState(null);
  const [itemHistoryDialogItem, setItemHistoryDialogItem] = useState(null);
  const [pendingIssueDialogItem, setPendingIssueDialogItem] = useState(null);
  const [pendingIssueTarget, setPendingIssueTarget] = useState(null);

  const {
    selectedItems: selectedBulkItems,
    itemsToDiscount: selectedItemsToDiscount,
    itemsToRevert: selectedItemsToRevert,
    toggleItem: handleToggleBulkItem,
    toggleItems: handleToggleBulkItems,
    unselectItem: unselectBulkItem,
    unselectItems: unselectBulkItems,
  } = useBulkBillingItemSelection(auditNumber);
  const { isDetailsExpanded, toggleDetails, collapseDetails } = useAuditAccountDetails();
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
  const {
    itemDiscounts,
    selectedDiscountItem,
    setSelectedDiscountItem,
  } = discounts;
  const selectableBulkItems = getBillingItemsForDecision(
    billingGeneralItems,
    itemDiscounts,
  ).filter((item) => (Number(item.billedQuantity) || 0) > 0);
  const isTotalDiscounted =
    selectableBulkItems.length > 0 &&
    selectableBulkItems.every(
      (item) =>
        (Number(item.discountedItemQuantity) || 0) >= (Number(item.billedQuantity) || 0),
    );
  const handleRefresh = useCallback(() => {
    refreshAudit();
    void refreshOccurrenceProtocols();
  }, [refreshAudit, refreshOccurrenceProtocols]);
  const itemActions = useAuditAccountItemActions({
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

  function handleTabChange(tab) {
    setActiveTab(tab);
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(null);
    setItemHistoryDialogItem(null);
    setPendingIssueTarget(null);
  }

  function handleOpenPendingIssues(item) {
    setOccurrenceDialogItem(null);
    setPendingIssueDialogItem(item);
  }

  const handleOpenProtocol = useCallback(
    (item, protocols) => {
      setOccurrenceDialogItem(null);
      openAuditProtocolItemWindow(auditNumber, item, protocols);
    },
    [auditNumber],
  );

  const handleOpenItemOpinions = useCallback((item) => {
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(item);
  }, []);

  const handleOpenItemHistory = useCallback((item) => {
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(null);
    setItemHistoryDialogItem(item);
  }, []);

  function handleSelectPendingIssue(issue) {
    setPendingIssueDialogItem(null);
    setActiveTab("Conta geral");
    setPendingIssueTarget(issue);
    collapseDetails();
  }

  return {
    auditNumber,
    isReadOnly,
    activeTab,
    handleTabChange,
    headerProps: {
      auditNumber,
      audit,
      guideNumber,
      protocolNumber,
      onBack: () => navigate(`/audits/${auditNumber}`),
      isReadOnly,
      isDetailsExpanded,
      onToggleDetails: toggleDetails,
    },
    details: {
      isExpanded: isDetailsExpanded,
      audit,
      isReadOnly,
      pendingIssues,
      billingGeneralItems,
      onSelectIssue: handleSelectPendingIssue,
    },
    accountActionsProps: {
      auditNumber,
      beneficiaryType: audit?.beneficiaryType,
      isRefreshing,
      onRefresh: handleRefresh,
      onFinalized: () =>
        navigate("/", { replace: true, state: { [AUDIT_LIST_REFRESH_STATE_KEY]: true } }),
      editability: { ...editability, isReadOnly },
      isReadOnly,
      selectedBulkItemCount: selectedItemsToDiscount.length,
      revertibleBulkItemCount: selectedItemsToRevert.length,
      onApplySelectedItemDiscount: itemActions.handleBulkItemDiscount,
      onReleaseSelectedItemDecision: itemActions.handleBulkItemRelease,
      onRevertSelectedItemDiscount: itemActions.handleBulkItemReversal,
      itemChecklist,
      isBulkItemActionSaving: itemActions.isSavingItemGlosa,
    },
    loadError,
    itemGlosaError: itemActions.itemGlosaError,
    tabProviders: {
      pendingIssueCounts: pendingIssues.counts,
      onOpenPendingIssues: handleOpenPendingIssues,
      occurrenceProtocols,
      onOpenProtocol: handleOpenProtocol,
      onOpenItemOpinions: handleOpenItemOpinions,
      onOpenItemHistory: handleOpenItemHistory,
    },
    tabContentProps: {
      key: auditNumber,
      activeTab,
      audit,
      auditNumber,
      accountNumber,
      billingGeneralItems,
      selectableBulkItems,
      billingHeader,
      billingItems,
      billingTransactionId,
      isReadOnly,
      isTotalDiscounted,
      onRefreshAudit: refreshAudit,
      itemDiscounts,
      onDiscountItemAction: itemActions.handleDiscountItemAction,
      onOpenOccurrences: setOccurrenceDialogItem,
      pendingIssueTarget,
      onPendingIssueNavigationHandled: () => setPendingIssueTarget(null),
      itemChecklist,
    },
    selectionContext: {
      hasSelection: Object.keys(selectedBulkItems).length > 0,
      isSelected: (key) => Boolean(selectedBulkItems[key]),
      toggleItem: handleToggleBulkItem,
      toggleItems: handleToggleBulkItems,
    },
    dialogProps: {
      auditNumber,
      accountNumber,
      billingTransactionId,
      occurrenceDialogItem,
      setOccurrenceDialogItem,
      itemOpinionsDialogItem,
      setItemOpinionsDialogItem,
      itemHistoryDialogItem,
      setItemHistoryDialogItem,
      pendingIssueDialogItem,
      setPendingIssueDialogItem,
      pendingIssues,
      isReadOnly,
      selectedDiscountItem,
      setSelectedDiscountItem,
      handleItemDiscount: itemActions.handleItemDiscount,
      isSavingItemGlosa: itemActions.isSavingItemGlosa,
      itemGlosaError: itemActions.itemGlosaError,
    },
  };
}

export default useAuditAccountController;
