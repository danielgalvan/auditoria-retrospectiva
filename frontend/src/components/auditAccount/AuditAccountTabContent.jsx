import { lazy, Suspense } from "react";

import { useAuditAccountTabItems } from "./tabs/useAuditAccountTabItems";
import { BillingItemChecklistProvider } from "./checklist/BillingItemChecklistProvider";
import AccountItemsHorizontalScrollbar from "./shared/AccountItemsHorizontalScrollbar";
import useAdvanceAuditGuides from "./advanceAudit/useAdvanceAuditGuides";
import AdvanceAuditFooterContext from "./advanceAudit/AdvanceAuditFooterContext";
import AuditAccountEmptyState from "./shared/AuditAccountEmptyState";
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
  selectableBulkItems,
  billingHeader,
  billingItems,
  billingTransactionId,
  isReadOnly,
  isTotalDiscounted,
  onRefreshAudit,
  itemDiscounts,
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
    enabled: activeTab === "Aud. antecipada",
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
  const emptyMessage = getEmptyMessage(activeTab, items, billingItems);
  const itemActions = {
    auditNumber,
    isTotalDiscounted,
    onDiscountItem: onDiscountItemAction,
    onSelectOccurrenceItem,
    onOpenOccurrences,
    isReadOnly,
  };
  return (
    <BillingItemChecklistProvider value={itemChecklist}>
      <AdvanceAuditFooterContext.Provider value={{ ...advanceAuditData, activeTab }}>
        <div className="audit-account-tab-content">
          <Suspense fallback={<p className="audit-account-tab-loading">Carregando aba...</p>}>
            {activeTab === "Conta geral" && !emptyMessage && (
              <AccountGeneral
                items={items}
                selectableBulkItems={selectableBulkItems}
                pendingIssueTarget={pendingIssueTarget}
                onPendingIssueNavigationHandled={onPendingIssueNavigationHandled}
                {...itemActions}
              />
            )}
            {activeTab === "Guias" && !emptyMessage && (
              <AccountGuides auditNumber={auditNumber} items={billingItems} />
            )}
            {ExpenseTab && !emptyMessage && (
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
            {activeTab === "Itens glosados" && !emptyMessage && (
              <AccountDiscountedItems items={items} {...itemActions} />
            )}
            {emptyMessage && (
              <AuditAccountEmptyState label={`${activeTab} da análise`}>
                {emptyMessage}
              </AuditAccountEmptyState>
            )}
            {activeTab === "Aud. antecipada" && (
              <AccountAdvanceAudit
                auditNumber={auditNumber}
                data={advanceAuditData}
                isLoading={advanceAudit.isLoading}
                error={advanceAudit.error}
                {...advanceAudit.itemActions}
              />
            )}
            <AccountItemsHorizontalScrollbar />
          </Suspense>
        </div>
      </AdvanceAuditFooterContext.Provider>
    </BillingItemChecklistProvider>
  );
}

function getEmptyMessage(activeTab, items, billingItems) {
  const messages = {
    "Conta geral": "Nenhum item faturado encontrado para esta análise.",
    Guias: "Nenhuma guia encontrada para esta análise.",
    Procedimentos: "Nenhum procedimento encontrado para esta análise.",
    Pacotes: "Nenhum pacote encontrado para esta análise.",
    Diárias: "Nenhuma diária encontrada para esta análise.",
    Taxas: "Nenhuma taxa encontrada para esta análise.",
    Materiais: "Nenhum material encontrado para esta análise.",
    Medicamentos: "Nenhum medicamento encontrado para esta análise.",
    OPME: "Nenhum item de OPME encontrado para esta análise.",
    Gases: "Nenhum gás encontrado para esta análise.",
    "Proc. hemoterápicos": "Nenhum procedimento hemoterápico encontrado para esta análise.",
    "Itens glosados": "Nenhum item glosado encontrado para esta análise.",
  };
  const message = messages[activeTab];
  if (!message) return "";

  if (activeTab === "Guias") {
    const hasGuide = (billingItems || []).some((item) => item.guideNumber || item.guideSequence);
    return hasGuide ? "" : message;
  }

  return items.length ? "" : message;
}

export default AuditAccountTabContent;
