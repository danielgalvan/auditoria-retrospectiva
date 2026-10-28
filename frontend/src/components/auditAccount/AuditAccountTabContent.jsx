import { lazy, Suspense } from "react";

import { useAuditAccountTabItems } from "./tabs/useAuditAccountTabItems";
import { BillingItemChecklistProvider } from "./checklist/BillingItemChecklistProvider";
import { BillingItemSelectionProvider } from "./selection/BillingItemSelectionProvider";
import AccountItemsHorizontalScrollbar from "./shared/AccountItemsHorizontalScrollbar";
import AdvanceAuditGuides from "./advanceAudit/AdvanceAuditGuides";
import useAdvanceAuditGuides from "./advanceAudit/useAdvanceAuditGuides";
import AdvanceAuditFooterContext from "./advanceAudit/AdvanceAuditFooterContext";
import { isAdvanceAuditCategoryTab } from "./advanceAudit/advanceAuditCategories";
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
  const advanceAudit = useAdvanceAuditGuides({
    auditNumber,
    transactionId: billingTransactionId,
    isReadOnly,
  });
  const advanceAuditData = advanceAudit.data;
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
                  isAdvanceAuditLoading={advanceAudit.isLoading}
                  advanceAuditError={advanceAudit.error}
                  advanceAuditItemActions={advanceAudit.itemActions}
                  pendingIssueTarget={pendingIssueTarget}
                  onPendingIssueNavigationHandled={onPendingIssueNavigationHandled}
                  {...itemActions}
                />
              )}
              {activeTab === "Guias" && (
                <AccountGuides
                  auditNumber={auditNumber}
                  items={billingItems}
                  advanceGuides={advanceAuditData.guides}
                />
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
                  isLoading={advanceAudit.isLoading}
                  error={advanceAudit.error}
                  {...advanceAudit.itemActions}
                />
              )}
              {isAdvanceAuditCategoryTab(activeTab) && (
                <AdvanceAuditGuides
                  data={advanceAuditData}
                  isLoading={advanceAudit.isLoading}
                  error={advanceAudit.error}
                  activeTab={activeTab}
                  title="Guias de autorização antecipada"
                  {...advanceAudit.itemActions}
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
