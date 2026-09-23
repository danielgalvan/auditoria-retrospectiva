import { lazy, Suspense, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssues from "./pendingIssues/PendingIssues";
import AccountActions from "./actions/AccountActions";
import ItemDiscountDialog from "./actions/ItemDiscountDialog";
import { useAuditEditability } from "../../hooks/useAuditEditability";
import { applyItemDiscounts } from "../../utils/itemDiscounts";
import { parseCurrency } from "../../utils/currency";
import {
  buildGeneralAccountItems,
  getAccountReferences,
  getItemOriginTab,
  selectAccountItems,
  selectGeneralItemsByExpenseType,
} from "./billingItemSelectors";
import { useAuditAccountData } from "./useAuditAccountData";
import { useItemDiscounts } from "./useItemDiscounts";

import "./AuditAccount.css";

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

function AuditAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [activeTab, setActiveTab] = useState("Conta geral");
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(true);
  const [selectedOccurrenceItem, setSelectedOccurrenceItem] = useState(null);
  const { isReadOnly } = useAuditEditability(auditNumber);
  const accountData = useAuditAccountData(auditNumber, location.state);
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
    applyTotalDiscount,
    handleItemAction,
    handleItemDiscount,
    isTotalDiscounted,
    itemDiscounts,
    revertTotalDiscount,
    selectedDiscountItem,
    setSelectedDiscountItem,
    totalDiscountDetails,
  } = discounts;
  const effectiveBillingGeneralItems = useMemo(
    () => applyItemDiscounts(billingGeneralItems, itemDiscounts),
    [billingGeneralItems, itemDiscounts],
  );
  const { guideNumber, protocolNumber } = getAccountReferences(
    billingItems,
    accountNumber,
    location.state,
  );
  const generalItemsByExpenseType = (expenseType, options) =>
    selectGeneralItemsByExpenseType({
      billingItems,
      generalItems: effectiveBillingGeneralItems,
      billingHeader,
      expenseType,
      ...options,
    });
  const handleDiscountItemAction = (item) => {
    setSelectedOccurrenceItem(item);
    handleItemAction(item);
  };
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSelectedOccurrenceItem(null);
  };

  return (
    <div
      className={`audit-account${isReadOnly ? " is-read-only" : ""}${
        isDetailsExpanded ? " has-expanded-details" : ""
      }`}
    >
      <AccountHeader
        auditNumber={auditNumber}
        accountNumber={accountNumber}
        audit={audit}
        guideNumber={guideNumber}
        protocolNumber={protocolNumber}
        onBack={() => navigate(`/audits/${auditNumber}`)}
        isReadOnly={isReadOnly}
        isDetailsExpanded={isDetailsExpanded}
        onToggleDetails={() => setIsDetailsExpanded((expanded) => !expanded)}
      />

      {isDetailsExpanded && (
        <div id="audit-account-details" className="audit-account-content">
          <section className="audit-account-main">
            <AccountData audit={audit} isReadOnly={isReadOnly} />
          </section>

          <PendingIssues
            auditNumber={auditNumber}
            accountNumber={accountNumber}
            transactionId={billingTransactionId}
            itemContext={selectedOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        </div>
      )}

      <AccountActions
        auditNumber={auditNumber}
        accountNumber={accountNumber}
        guideNumber={guideNumber}
        protocolNumber={protocolNumber}
        isRefreshing={isRefreshing}
        onRefresh={refreshAudit}
        isTotalDiscounted={isTotalDiscounted}
        totalDiscountDetails={totalDiscountDetails}
        isReadOnly={isReadOnly}
        onApplyTotalDiscount={applyTotalDiscount}
        onRevertTotalDiscount={revertTotalDiscount}
      />

      <AccountTabs activeTab={activeTab} onTabChange={handleTabChange} />

      {loadError && (
        <p className="audit-account-load-error" role="alert">
          {loadError}
        </p>
      )}

      <div
        className={`audit-account-tab-content${activeTab === "Conta geral" ? " is-account-general" : ""}`}
      >
        <Suspense fallback={<p className="audit-account-tab-loading">Carregando aba...</p>}>
          {activeTab === "Conta geral" && (
            <AccountGeneral
              items={buildGeneralAccountItems(billingItems, effectiveBillingGeneralItems)}
              isDetailsExpanded={isDetailsExpanded}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Guias" && (
            <AccountGuides items={selectAccountItems(billingItems, accountNumber)} />
          )}
          {activeTab === "Procedimentos" && (
            <AccountProcedures
              audit={audit}
              items={generalItemsByExpenseType("1", {
                requiresProcedureAccount: true,
                procedureType: "P",
              })}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Pacotes" && (
            <AccountPackages
              audit={audit}
              items={generalItemsByExpenseType("4", { requiresProcedureAccount: true })}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Diárias" && (
            <AccountDailies
              audit={audit}
              items={generalItemsByExpenseType("3")}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Taxas" && (
            <AccountFees
              audit={audit}
              items={generalItemsByExpenseType("2")}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Materiais" && (
            <AccountMaterials
              audit={audit}
              items={generalItemsByExpenseType("3", { requiresMaterialAccount: true })}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Medicamentos" && (
            <AccountMedications
              audit={audit}
              items={generalItemsByExpenseType("2", { requiresMaterialAccount: true })}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "OPME" && (
            <AccountOpme
              audit={audit}
              items={generalItemsByExpenseType("7", { requiresMaterialAccount: true })}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Gases" && (
            <AccountGases
              audit={audit}
              items={generalItemsByExpenseType("1", { requiresMaterialAccount: true })}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Proc. hemoterápicos" && (
            <AccountHemotherapy
              audit={audit}
              items={generalItemsByExpenseType("1", {
                requiresProcedureAccount: true,
                procedureType: "HM",
              })}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Honorários" && (
            <AccountHonoraria
              key={`${accountNumber}-${billingTransactionId}`}
              auditNumber={auditNumber}
              accountNumber={accountNumber}
              transactionId={billingTransactionId}
              itemDiscounts={itemDiscounts}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Itens glosados" && (
            <AccountDiscountedItems
              items={effectiveBillingGeneralItems
                .filter((item) => parseCurrency(item.auditedValue) > 0)
                .map((item) => ({ ...item, originTab: getItemOriginTab(item) }))}
              isTotalDiscounted={isTotalDiscounted}
              onDiscountItem={handleDiscountItemAction}
              onSelectOccurrenceItem={setSelectedOccurrenceItem}
              isReadOnly={isReadOnly}
            />
          )}
          {activeTab === "Aud. antecipada" && <AccountAdvanceAudit />}
        </Suspense>
      </div>

      {selectedDiscountItem && (
        <ItemDiscountDialog
          key={selectedDiscountItem.id}
          item={selectedDiscountItem}
          onClose={() => setSelectedDiscountItem(null)}
          onConfirm={handleItemDiscount}
        />
      )}
    </div>
  );
}

export default AuditAccount;
