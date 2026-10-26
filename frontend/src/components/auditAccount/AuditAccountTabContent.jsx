import { lazy, Suspense, useEffect, useState } from "react";

import { useAuditAccountTabItems } from "./tabs/useAuditAccountTabItems";
import { BillingItemChecklistProvider } from "./checklist/BillingItemChecklistProvider";
import { BillingItemSelectionProvider } from "./selection/BillingItemSelectionProvider";
import AccountItemsHorizontalScrollbar from "./shared/AccountItemsHorizontalScrollbar";
import AdvanceAuditGuides from "./advanceAudit/AdvanceAuditGuides";
import AdvanceAuditFooterContext from "./advanceAudit/AdvanceAuditFooterContext";
import { isAdvanceAuditCategoryTab } from "./advanceAudit/advanceAuditCategories";
import {
  getAdvanceAuditGuides,
  glossAdvanceAuditItem,
  setAdvanceAuditOccurrenceStatus,
  undoAdvanceAuditItemGlosa,
} from "../../services/audit/context/auditAuthorizationsService";

const AccountGeneral = lazy(() => import("./general/AccountGeneral"));
const AccountGuides = lazy(() => import("./guides/AccountGuides"));
const AccountProcedures = lazy(() => import("./procedures/AccountProcedures"));
const AccountPackages = lazy(() => import("./packages/AccountPackages"));
const AccountDailies = lazy(() => import("./dailies/AccountDailies"));
const AccountFees = lazy(() => import("./fees/AccountFees"));
const AccountMaterials = lazy(() => import("./materials/AccountMaterials"));
const AccountMedications = lazy(() => import("./medications/AccountMedications"));
const AccountOpme = lazy(() => import("./opme/AccountOpme"));
const AccountGases = lazy(() => import("./gases/AccountGases"));
const AccountHemotherapy = lazy(() => import("./hemotherapy/AccountHemotherapy"));
const AccountHonoraria = lazy(() => import("./fees/AccountHonoraria"));
const AccountDiscountedItems = lazy(() => import("./discountedItems/AccountDiscountedItems"));
const AccountAdvanceAudit = lazy(() => import("./advanceAudit/AccountAdvanceAudit"));

const expenseTabComponents = {
  Procedimentos: AccountProcedures,
  Pacotes: AccountPackages,
  Diárias: AccountDailies,
  Taxas: AccountFees,
  Materiais: AccountMaterials,
  Medicamentos: AccountMedications,
  OPME: AccountOpme,
  Gases: AccountGases,
  "Proc. hemoterápicos": AccountHemotherapy,
};

function AuditAccountTabContent({
  activeTab,
  audit,
  auditNumber,
  billingGeneralItems,
  billingHeader,
  billingItems,
  billingTransactionId,
  isReadOnly,
  isTotalDiscounted,
  onRefreshAudit,
  itemDiscounts,
  selectedBulkItems = {},
  onToggleBulkItem,
  onDiscountItemAction,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  pendingIssueTarget,
  onPendingIssueNavigationHandled,
  itemChecklist,
}) {
  const [advanceAuditData, setAdvanceAuditData] = useState({
    guides: [],
    items: [],
    occurrences: [],
  });
  const [isAdvanceAuditLoading, setIsAdvanceAuditLoading] = useState(false);
  const [advanceAuditError, setAdvanceAuditError] = useState("");
  const [advanceAuditReloadVersion, setAdvanceAuditReloadVersion] = useState(0);
  const [advanceAuditItemActionId, setAdvanceAuditItemActionId] = useState("");
  const [advanceAuditOccurrenceActionId, setAdvanceAuditOccurrenceActionId] = useState("");
  const [advanceAuditActionError, setAdvanceAuditActionError] = useState("");

  useEffect(() => {
    if (!auditNumber || !billingTransactionId) {
      setAdvanceAuditData({ guides: [], items: [], occurrences: [] });
      setAdvanceAuditError("");
      setIsAdvanceAuditLoading(false);
      return undefined;
    }

    let isCurrent = true;
    setIsAdvanceAuditLoading(true);
    setAdvanceAuditError("");
    getAdvanceAuditGuides(auditNumber, billingTransactionId)
      .then((data) => {
        if (isCurrent) setAdvanceAuditData(data || { guides: [], items: [], occurrences: [] });
      })
      .catch((loadError) => {
        if (isCurrent) {
          setAdvanceAuditError(
            loadError.message || "Não foi possível carregar as guias da auditoria antecipada.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setIsAdvanceAuditLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [auditNumber, billingTransactionId, advanceAuditReloadVersion]);

  async function handleAdvanceAuditItemGlosa(item, details) {
    if (isReadOnly || !billingTransactionId) return;
    setAdvanceAuditActionError("");
    setAdvanceAuditItemActionId(String(item.id));
    try {
      await glossAdvanceAuditItem(auditNumber, billingTransactionId, item, details);
      setAdvanceAuditReloadVersion((version) => version + 1);
    } finally {
      setAdvanceAuditItemActionId("");
    }
  }

  async function handleAdvanceAuditItemGlosaReversal(item) {
    if (isReadOnly || !billingTransactionId) return;
    setAdvanceAuditActionError("");
    setAdvanceAuditItemActionId(String(item.id));
    try {
      await undoAdvanceAuditItemGlosa(auditNumber, billingTransactionId, item);
      setAdvanceAuditReloadVersion((version) => version + 1);
    } catch (actionError) {
      setAdvanceAuditActionError(
        actionError.message || "Não foi possível desfazer a glosa do item da guia.",
      );
    } finally {
      setAdvanceAuditItemActionId("");
    }
  }

  async function handleAdvanceAuditOccurrenceToggle(item, occurrence, active) {
    if (isReadOnly || !billingTransactionId) return;
    const actionId = `${occurrence.type}:${occurrence.id}`;
    setAdvanceAuditOccurrenceActionId(actionId);
    try {
      await setAdvanceAuditOccurrenceStatus(
        auditNumber,
        billingTransactionId,
        item,
        occurrence,
        active,
      );
      setAdvanceAuditReloadVersion((version) => version + 1);
    } finally {
      setAdvanceAuditOccurrenceActionId("");
    }
  }

  const advanceAuditItemActions = {
    isReadOnly,
    actionError: advanceAuditActionError,
    onDismissActionError: () => setAdvanceAuditActionError(""),
    onGlossItem: handleAdvanceAuditItemGlosa,
    onUndoGlossItem: handleAdvanceAuditItemGlosaReversal,
    onToggleOccurrence: handleAdvanceAuditOccurrenceToggle,
    itemActionInProgress: advanceAuditItemActionId,
    occurrenceActionInProgress: advanceAuditOccurrenceActionId,
  };

  const items = useAuditAccountTabItems(
    activeTab,
    billingItems,
    billingGeneralItems,
    billingHeader,
    itemDiscounts,
  );
  const ExpenseTab = expenseTabComponents[activeTab];
  const itemActions = {
    auditNumber,
    isTotalDiscounted,
    onDiscountItem: onDiscountItemAction,
    onSelectOccurrenceItem,
    onOpenOccurrences,
    isReadOnly,
  };
  const itemSelection = {
    hasSelection: Object.keys(selectedBulkItems).length > 0,
    isSelected: (key) => Boolean(selectedBulkItems[key]),
    toggleItem: onToggleBulkItem,
  };
  return (
    <BillingItemSelectionProvider value={itemSelection}>
      <BillingItemChecklistProvider value={itemChecklist}>
        <AdvanceAuditFooterContext.Provider value={{ ...advanceAuditData, activeTab }}>
          <div className="audit-account-tab-content">
            <Suspense fallback={<p className="audit-account-tab-loading">Carregando aba...</p>}>
              {activeTab === "Conta geral" && (
                <AccountGeneral
                  items={items}
                  advanceAuditData={advanceAuditData}
                  isAdvanceAuditLoading={isAdvanceAuditLoading}
                  advanceAuditError={advanceAuditError}
                  advanceAuditItemActions={advanceAuditItemActions}
                  pendingIssueTarget={pendingIssueTarget}
                  onPendingIssueNavigationHandled={onPendingIssueNavigationHandled}
                  {...itemActions}
                />
              )}
              {activeTab === "Guias" && (
                <AccountGuides auditNumber={auditNumber} items={billingItems} />
              )}
              {ExpenseTab && (
                <ExpenseTab
                  audit={audit}
                  billingHeader={billingHeader}
                  items={items}
                  {...itemActions}
                />
              )}
              {activeTab === "Honorários" && (
                <AccountHonoraria
                  key={`${auditNumber}-${billingTransactionId}`}
                  auditNumber={auditNumber}
                  billingItems={billingItems}
                  billingGeneralItems={billingGeneralItems}
                  transactionId={billingTransactionId}
                  itemDiscounts={itemDiscounts}
                  onRefreshAudit={onRefreshAudit}
                  {...itemActions}
                />
              )}
              {activeTab === "Itens glosados" && (
                <AccountDiscountedItems items={items} {...itemActions} />
              )}
              {activeTab === "Aud. antecipada" && (
                <AccountAdvanceAudit
                  data={advanceAuditData}
                  isLoading={isAdvanceAuditLoading}
                  error={advanceAuditError}
                  {...advanceAuditItemActions}
                />
              )}
              {isAdvanceAuditCategoryTab(activeTab) && (
                <AdvanceAuditGuides
                  data={advanceAuditData}
                  isLoading={isAdvanceAuditLoading}
                  error={advanceAuditError}
                  activeTab={activeTab}
                  title="Guias de autorização antecipada"
                  {...advanceAuditItemActions}
                />
              )}
              <AccountItemsHorizontalScrollbar />
            </Suspense>
          </div>
        </AdvanceAuditFooterContext.Provider>
      </BillingItemChecklistProvider>
    </BillingItemSelectionProvider>
  );
}

export default AuditAccountTabContent;
