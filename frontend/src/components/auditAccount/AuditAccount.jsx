import { useCallback, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssuesPanel from "./pendingIssues/PendingIssuesPanel";
import AuditOccurrencesDialog from "./occurrences/AuditOccurrencesDialog";
import ItemOpinionsDialog from "./occurrences/ItemOpinionsDialog";
import { ItemOpinionsActionsProvider } from "./occurrences/ItemOpinionsActionsContext";
import AuditProtocolItemDialog from "./occurrences/AuditProtocolItemDialog";
import AuditOccurrenceProtocolsProvider from "./occurrences/AuditOccurrenceProtocolsProvider";
import { useAuditOccurrenceProtocols } from "./occurrences/useAuditOccurrenceProtocols";
import PendingIssueManagerDialog from "./pendingIssues/PendingIssueManagerDialog";
import { PendingIssueActionsProvider } from "./pendingIssues/PendingIssueActionsContext";
import { useAuditPendingIssues } from "./pendingIssues/useAuditPendingIssues";
import AccountActions from "./actions/AccountActions";
import ItemDiscountDialog from "./actions/discounts/item/ItemDiscountDialog";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import {
  getResponsibleAccessDecision,
  getStartAnalysisDecision,
} from "../../utils/auditEditability";
import { getAccountReferences } from "./checklist/billingItemSelectors";
import { applyItemDiscounts } from "../../utils/itemDiscounts";
import AuditAccountTabContent from "./AuditAccountTabContent";
import { useAuditAccountData } from "./data/useAuditAccountData";
import { useItemDiscounts } from "./actions/discounts/item/useItemDiscounts";
import { useAuditAccountDetails } from "./data/useAuditAccountDetails";
import { useAuditItemChecklist } from "./checklist/useAuditItemChecklist";
import { useBulkBillingItemSelection } from "./selection/useBulkBillingItemSelection";
import {
  glossBillingItemsSequentially,
  releasePendingBillingItemsSequentially,
  releaseBillingItemsSequentially,
} from "./actions/discounts/bulk/billingItemBatchActions";
import {
  glossAuditBillingItem,
  releaseAuditBillingItem,
  revertAuditBillingItemParticipantGlosa,
} from "../../services/audit/items/billingItemsService";

import "./AuditAccount.css";

function getBulkItemLabel(item) {
  const code = item.code || item.number || item.procedureCode;
  const description = item.description || item.type || item.procedureDescription;
  return [code, description].filter(Boolean).join(" — ") || `Conta ${item.accountNumber}`;
}

function getBulkActionFailureMessage(action, succeededCount, totalCount, failures) {
  const failedItems = failures
    .slice(0, 3)
    .map(({ item, error }) => `${getBulkItemLabel(item)}: ${error.message}`)
    .join("; ");
  const remainingCount = failures.length - 3;
  const remainingMessage = remainingCount > 0 ? `; e mais ${remainingCount} item(ns)` : "";
  return `${action} em ${succeededCount} de ${totalCount} itens. Falhas: ${failedItems}${remainingMessage}`;
}

function getBillingItemsForDecision(items, itemDiscounts) {
  return applyItemDiscounts(items, itemDiscounts)
    .filter(
      (item) =>
        item.id &&
        (item.procedureAccountId || item.materialAccountId || item.procedureParticipantId),
    )
    .map((item) => {
      const isHonorariaParticipant =
        Boolean(item.isHonorariaParticipant) || Boolean(item.procedureParticipantId);
      return {
        ...item,
        isHonorariaParticipant,
        workItemId: item.workItemId ?? item.id,
        billedQuantity: isHonorariaParticipant ? 1 : Number(item.billedQuantity) || 0,
      };
    });
}

function AuditAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [activeTab, setActiveTab] = useState("Conta geral");
  const [isSavingItemGlosa, setIsSavingItemGlosa] = useState(false);
  const [itemGlosaError, setItemGlosaError] = useState("");
  const itemGlosaOperationInFlight = useRef(false);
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
  const [protocolDialogSelection, setProtocolDialogSelection] = useState(null);
  const [pendingIssueDialogItem, setPendingIssueDialogItem] = useState(null);
  const [pendingIssueTarget, setPendingIssueTarget] = useState(null);
  const editability = useAuditEditability(auditNumber);
  const { defaultReleaseMotiveId } = useInterfaceConfiguration();
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const isReadOnly =
    editability.isReadOnly ||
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
    applyTotalDiscount,
    handleItemDiscount: applyItemDiscount,
    handleItemAction,
    handleBulkItemDiscount: applyBulkItemDiscount,
    handleBulkItemRelease: applyBulkItemRelease,
    handleBulkItemReversal: revertBulkItemDiscount,
    isTotalDiscounted,
    itemDiscounts,
    revertTotalDiscount,
    selectedDiscountItem,
    setSelectedDiscountItem,
    totalDiscountDetails,
  } = discounts;

  const updateChecklistForItems = async (items, checked) => {
    for (const item of items) {
      await itemChecklist.toggleItem(item, checked);
    }
  };
  const handleBulkItemDiscount = async (details) => {
    const items = [...selectedItemsToDiscount];
    if (isReadOnly || items.length === 0) return;
    if (itemGlosaOperationInFlight.current) {
      throw new Error("Já existe uma decisão de item em andamento.");
    }
    if (!billingTransactionId) {
      throw new Error("Atualize os itens da conta antes de aplicar a glosa em lote.");
    }
    if (!Number(details.tissReasonSequence)) {
      throw new Error("Selecione um motivo TISS para aplicar a glosa aos itens.");
    }

    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      const { succeededItems, failures } = await glossBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        items,
        details,
      });
      if (succeededItems.length > 0) {
        applyBulkItemDiscount(succeededItems, { ...details, motiveType: "N" });
        unselectBulkItems(succeededItems);
        await updateChecklistForItems(succeededItems, true);
        refreshAudit();
      }
      if (failures.length > 0) {
        throw new Error(
          getBulkActionFailureMessage(
            "Glosa aplicada",
            succeededItems.length,
            items.length,
            failures,
          ),
        );
      }
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };
  const handleBulkItemReversal = async () => {
    const items = [...selectedItemsToRevert];
    if (isReadOnly || items.length === 0) return;
    if (itemGlosaOperationInFlight.current) {
      throw new Error("Já existe uma decisão de item em andamento.");
    }
    const motiveId = Number(defaultReleaseMotiveId);
    if (!motiveId) {
      throw new Error("Configure o motivo padrão de liberação para reverter as glosas.");
    }
    if (!billingTransactionId) {
      throw new Error("Atualize os itens da conta antes de reverter as glosas em lote.");
    }

    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      const { succeededItems, failures } = await releaseBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        motiveId,
        items,
      });
      if (succeededItems.length > 0) {
        revertBulkItemDiscount(succeededItems);
        unselectBulkItems(succeededItems);
        await updateChecklistForItems(succeededItems, true);
        refreshAudit();
      }
      if (failures.length > 0) {
        throw new Error(
          getBulkActionFailureMessage(
            "Glosas revertidas",
            succeededItems.length,
            items.length,
            failures,
          ),
        );
      }
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };
  const handleBulkItemRelease = async (details) => {
    const items = [...selectedItemsToDiscount];
    if (isReadOnly || items.length === 0) return;
    if (itemGlosaOperationInFlight.current) {
      throw new Error("Já existe uma decisão de item em andamento.");
    }
    if (!billingTransactionId) {
      throw new Error("Atualize os itens da conta antes de liberar os itens selecionados.");
    }

    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      const { succeededItems, failures } = await releasePendingBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        items,
        details,
      });
      if (succeededItems.length > 0) {
        applyBulkItemRelease(succeededItems, details);
        unselectBulkItems(succeededItems);
        await updateChecklistForItems(succeededItems, true);
        refreshAudit();
      }
      if (failures.length > 0) {
        throw new Error(
          getBulkActionFailureMessage(
            "Liberação aplicada",
            succeededItems.length,
            items.length,
            failures,
          ),
        );
      }
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };
  const handleTotalDiscount = async (details) => {
    if (isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) {
      throw new Error(
        "Não foi possível iniciar a glosa total. Atualize os itens e tente novamente.",
      );
    }
    if (!Number(details.tissReasonSequence)) {
      throw new Error("Selecione um motivo TISS para aplicar a glosa total.");
    }
    const items = getBillingItemsForDecision(billingGeneralItems, itemDiscounts).filter(
      (item) => (Number(item.billedQuantity) || 0) > (Number(item.discountedItemQuantity) || 0),
    );
    if (items.length === 0) throw new Error("Não há itens pendentes para glosar.");

    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      const { succeededItems, failures } = await glossBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        items,
        details,
      });
      if (succeededItems.length > 0) {
        applyBulkItemDiscount(succeededItems, { ...details, motiveType: "N" });
        unselectBulkItems(succeededItems);
        if (failures.length === 0) await itemChecklist.setAll(true);
        else await updateChecklistForItems(succeededItems, true);
        refreshAudit();
      }
      if (failures.length > 0) {
        throw new Error(
          getBulkActionFailureMessage(
            "Glosa total aplicada",
            succeededItems.length,
            items.length,
            failures,
          ),
        );
      }
      applyTotalDiscount(details);
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };
  const handleTotalDiscountReversal = async () => {
    if (isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) {
      throw new Error(
        "Não foi possível iniciar a reversão da glosa total. Atualize os itens e tente novamente.",
      );
    }
    const motiveId = Number(defaultReleaseMotiveId);
    if (!motiveId) {
      throw new Error("Configure o motivo padrão de liberação para reverter a glosa total.");
    }
    const items = getBillingItemsForDecision(billingGeneralItems, itemDiscounts).filter(
      (item) => (Number(item.discountedItemQuantity) || 0) > 0,
    );
    if (items.length === 0) throw new Error("Não há itens glosados para reverter.");

    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      const { succeededItems, failures } = await releaseBillingItemsSequentially({
        auditNumber,
        transactionId: billingTransactionId,
        motiveId,
        items,
      });
      if (succeededItems.length > 0) {
        revertBulkItemDiscount(succeededItems);
        unselectBulkItems(succeededItems);
        if (failures.length === 0) await itemChecklist.setAll(true);
        else await updateChecklistForItems(succeededItems, true);
        refreshAudit();
      }
      if (failures.length > 0) {
        throw new Error(
          getBulkActionFailureMessage(
            "Glosas totais revertidas",
            succeededItems.length,
            items.length,
            failures,
          ),
        );
      }
      revertTotalDiscount();
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };
  const { guideNumber, protocolNumber } = getAccountReferences(
    billingItems,
    accountNumber,
    location.state,
  );
  const handleItemDiscount = async (details) => {
    const item = selectedDiscountItem;
    if (!item || isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) return;
    setItemGlosaError("");
    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      const saveDecision =
        details.motiveType === "N" ? glossAuditBillingItem : releaseAuditBillingItem;
      await saveDecision(auditNumber, billingTransactionId, item, details);
      if (item.isHonorariaParticipant) {
        setSelectedDiscountItem(null);
      } else {
        applyItemDiscount(details);
      }
      unselectBulkItem(item);
      void itemChecklist.toggleItem(item, true);
      refreshAudit();
    } catch (error) {
      setItemGlosaError(error.message || "Não foi possível salvar a decisão do item.");
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };
  const handleItemDiscountReversal = async (item) => {
    if (isReadOnly || itemGlosaOperationInFlight.current || !billingTransactionId) return;
    const motiveId = Number(defaultReleaseMotiveId);
    const releasedQuantity = Number(item.billedQuantity) || 0;
    if (!motiveId) {
      setItemGlosaError(
        "Configure o motivo padrão de liberação para desfazer a glosa sem abrir a janela.",
      );
      return;
    }
    if (releasedQuantity <= 0) return;

    setItemGlosaError("");
    itemGlosaOperationInFlight.current = true;
    setIsSavingItemGlosa(true);
    try {
      if (item.isHonorariaParticipant) {
        await revertAuditBillingItemParticipantGlosa(
          auditNumber,
          billingTransactionId,
          item,
          motiveId,
        );
      } else {
        await releaseAuditBillingItem(auditNumber, billingTransactionId, item, {
          reason: motiveId,
          releasedQuantity,
          notes: "",
        });
      }
      unselectBulkItem(item);
      void itemChecklist.toggleItem(item, true);
      refreshAudit();
    } catch (error) {
      setItemGlosaError(error.message || "Não foi possível desfazer a glosa do item.");
    } finally {
      itemGlosaOperationInFlight.current = false;
      setIsSavingItemGlosa(false);
    }
  };
  const handleDiscountItemAction = (item) => {
    if (itemGlosaOperationInFlight.current) return;
    setItemGlosaError("");
    if (item.revertDiscount) {
      void handleItemDiscountReversal(item);
      return;
    }
    handleItemAction(item);
  };
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setOccurrenceDialogItem(null);
    setItemOpinionsDialogItem(null);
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
