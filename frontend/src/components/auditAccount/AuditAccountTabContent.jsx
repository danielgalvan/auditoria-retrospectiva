import { lazy, Suspense, useMemo } from "react";

import { applyItemDiscounts } from "../../utils/itemDiscounts";
import { parseCurrency } from "../../utils/currency";
import {
  attachAccountProviders,
  buildGeneralAccountItems,
  getItemOriginTab,
  selectGeneralItemsByExpenseType,
} from "./billingItemSelectors";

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

function AuditAccountTabContent({
  activeTab,
  audit,
  auditNumber,
  accountNumber,
  billingGeneralItems,
  billingHeader,
  billingItems,
  billingTransactionId,
  isDetailsExpanded,
  isReadOnly,
  isTotalDiscounted,
  itemDiscounts,
  onDiscountItemAction,
  onSelectOccurrenceItem,
}) {
  const effectiveBillingGeneralItems = useMemo(
    () => applyItemDiscounts(billingGeneralItems, itemDiscounts),
    [billingGeneralItems, itemDiscounts],
  );
  const getGeneralItems = (expenseType, options) =>
    selectGeneralItemsByExpenseType({
      billingItems,
      generalItems: effectiveBillingGeneralItems,
      billingHeader,
      expenseType,
      ...options,
    });

  return (
    <div
      className={`audit-account-tab-content${activeTab === "Conta geral" ? " is-account-general" : ""}`}
    >
      <Suspense fallback={<p className="audit-account-tab-loading">Carregando aba...</p>}>
        {activeTab === "Conta geral" && (
          <AccountGeneral
            items={buildGeneralAccountItems(billingItems, effectiveBillingGeneralItems)}
            isDetailsExpanded={isDetailsExpanded}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Guias" && (
          <AccountGuides auditNumber={auditNumber} items={billingItems} />
        )}
        {activeTab === "Procedimentos" && (
          <AccountProcedures
            audit={audit}
            items={getGeneralItems("1", {
              requiresProcedureAccount: true,
              procedureType: "P",
            })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Pacotes" && (
          <AccountPackages
            audit={audit}
            items={getGeneralItems("4", { requiresProcedureAccount: true })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Diárias" && (
          <AccountDailies
            audit={audit}
            items={getGeneralItems("3")}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Taxas" && (
          <AccountFees
            audit={audit}
            items={getGeneralItems("2")}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Materiais" && (
          <AccountMaterials
            audit={audit}
            items={getGeneralItems("3", { requiresMaterialAccount: true })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Medicamentos" && (
          <AccountMedications
            audit={audit}
            items={getGeneralItems("2", { requiresMaterialAccount: true })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "OPME" && (
          <AccountOpme
            audit={audit}
            items={getGeneralItems("7", { requiresMaterialAccount: true })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Gases" && (
          <AccountGases
            audit={audit}
            items={getGeneralItems("1", { requiresMaterialAccount: true })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Proc. hemoterápicos" && (
          <AccountHemotherapy
            audit={audit}
            items={getGeneralItems("1", {
              requiresProcedureAccount: true,
              procedureType: "HM",
            })}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Honorários" && (
          <AccountHonoraria
            key={`${accountNumber}-${billingTransactionId}`}
            auditNumber={auditNumber}
            accountNumber={accountNumber}
            billingItems={billingItems}
            transactionId={billingTransactionId}
            itemDiscounts={itemDiscounts}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Itens glosados" && (
          <AccountDiscountedItems
            items={attachAccountProviders(
              billingItems,
              effectiveBillingGeneralItems
                .filter((item) => parseCurrency(item.auditedValue) > 0)
                .map((item) => ({ ...item, originTab: getItemOriginTab(item) })),
            )}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItemAction}
            onSelectOccurrenceItem={onSelectOccurrenceItem}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === "Aud. antecipada" && <AccountAdvanceAudit />}
      </Suspense>
    </div>
  );
}

export default AuditAccountTabContent;
