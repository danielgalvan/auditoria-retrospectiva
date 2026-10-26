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
  saveAdvanceAuditItemDecision,
  setAdvanceAuditOccurrenceStatus,
  undoAdvanceAuditItemDecision,
} from "../../services/audit/context/auditAuthorizationsService";

const EMPTY_ADVANCE_AUDIT_DATA = { guides: [], items: [], occurrences: [] };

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
  const [advanceAuditResult, setAdvanceAuditResult] = useState({
    contextKey: "",
    reloadVersion: -1,
    data: EMPTY_ADVANCE_AUDIT_DATA,
    error: "",
  });
  const [advanceAuditReloadVersion, setAdvanceAuditReloadVersion] = useState(0);
  const [advanceAuditItemActionId, setAdvanceAuditItemActionId] = useState("");
  const [advanceAuditOccurrenceActionId, setAdvanceAuditOccurrenceActionId] = useState("");
  const [advanceAuditActionError, setAdvanceAuditActionError] = useState("");
  const advanceAuditContextKey =
    auditNumber && billingTransactionId ? `${auditNumber}:${billingTransactionId}` : "";
  const hasCurrentAdvanceAuditResult =
    Boolean(advanceAuditContextKey) &&
    advanceAuditResult.contextKey === advanceAuditContextKey &&
    advanceAuditResult.reloadVersion === advanceAuditReloadVersion;
  const advanceAuditData = hasCurrentAdvanceAuditResult
    ? advanceAuditResult.data
    : EMPTY_ADVANCE_AUDIT_DATA;
  const isAdvanceAuditLoading = Boolean(advanceAuditContextKey) && !hasCurrentAdvanceAuditResult;
  const advanceAuditError = hasCurrentAdvanceAuditResult ? advanceAuditResult.error : "";

  useEffect(() => {
    if (!advanceAuditContextKey) return undefined;

    let isCurrent = true;
    getAdvanceAuditGuides(auditNumber, billingTransactionId)
      .then((data) => {
        if (isCurrent) {
          setAdvanceAuditResult({
            contextKey: advanceAuditContextKey,
            reloadVersion: advanceAuditReloadVersion,
            data: data || EMPTY_ADVANCE_AUDIT_DATA,
            error: "",
          });
        }
      })
      .catch((loadError) => {
        if (isCurrent) {
          setAdvanceAuditResult({
            contextKey: advanceAuditContextKey,
            reloadVersion: advanceAuditReloadVersion,
            data: EMPTY_ADVANCE_AUDIT_DATA,
            error:
              loadError.message || "Não foi possível carregar as guias da auditoria antecipada.",
          });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [advanceAuditContextKey, advanceAuditReloadVersion, auditNumber, billingTransactionId]);

  async function refreshAdvanceAuditGuides() {
    const data = await getAdvanceAuditGuides(auditNumber, billingTransactionId);
    const refreshedData = data || EMPTY_ADVANCE_AUDIT_DATA;
    setAdvanceAuditResult({
      contextKey: advanceAuditContextKey,
      reloadVersion: advanceAuditReloadVersion,
      data: refreshedData,
      error: "",
    });
    return refreshedData;
  }

  async function handleOpenAdvanceAuditItemDecision(item) {
    if (isReadOnly || !billingTransactionId) return null;
    setAdvanceAuditActionError("");
    setAdvanceAuditItemActionId(String(item.id));
    try {
      const data = await refreshAdvanceAuditGuides();
      const currentItem = data.items.find(
        (candidate) =>
          String(candidate.id) === String(item.id) &&
          String(candidate.guideSequence) === String(item.guideSequence) &&
          candidate.sourceType === item.sourceType,
      );
      const currentGuide = data.guides.find(
        (candidate) => String(candidate.sequence) === String(item.guideSequence),
      );
      if (!currentItem || !currentGuide) {
        setAdvanceAuditActionError("Não foi possível localizar o item atualizado na guia.");
        return null;
      }
      if (currentGuide.authorizedAt && String(currentGuide.status) !== "2") {
        setAdvanceAuditActionError(
          "A guia já foi autorizada e não aceita alteração das decisões dos itens.",
        );
        return null;
      }
      return currentItem;
    } catch (loadError) {
      setAdvanceAuditActionError(
        loadError.message || "Não foi possível atualizar os dados do item da guia.",
      );
      throw loadError;
    } finally {
      setAdvanceAuditItemActionId("");
    }
  }

  async function handleAdvanceAuditItemDecision(item, details) {
    if (isReadOnly || !billingTransactionId) return;
    setAdvanceAuditActionError("");
    setAdvanceAuditItemActionId(String(item.id));
    try {
      await saveAdvanceAuditItemDecision(auditNumber, billingTransactionId, item, details);
      try {
        await refreshAdvanceAuditGuides();
      } catch {
        setAdvanceAuditReloadVersion((version) => version + 1);
      }
    } catch (actionError) {
      setAdvanceAuditActionError(
        actionError.message || "Não foi possível registrar a decisão do item da guia.",
      );
      throw actionError;
    } finally {
      setAdvanceAuditItemActionId("");
    }
  }

  async function handleAdvanceAuditItemDecisionUndo(item) {
    if (isReadOnly || !billingTransactionId) return;
    setAdvanceAuditActionError("");
    setAdvanceAuditItemActionId(String(item.id));
    try {
      await undoAdvanceAuditItemDecision(auditNumber, billingTransactionId, item);
      try {
        await refreshAdvanceAuditGuides();
      } catch {
        setAdvanceAuditReloadVersion((version) => version + 1);
      }
    } catch (actionError) {
      setAdvanceAuditActionError(
        actionError.message || "Não foi possível desfazer a decisão do item da guia.",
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
    onOpenDecision: handleOpenAdvanceAuditItemDecision,
    onSaveDecision: handleAdvanceAuditItemDecision,
    onUndoDecision: handleAdvanceAuditItemDecisionUndo,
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
