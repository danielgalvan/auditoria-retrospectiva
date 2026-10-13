import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssues from "./pendingIssues/PendingIssues";
import AccountActions from "./actions/AccountActions";
import ItemDiscountDialog from "./actions/discounts/item/ItemDiscountDialog";
import { useAuditEditability } from "../../hooks/useAuditEditability";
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
  const { isDetailsExpanded, toggleDetails } = useAuditAccountDetails();
  const [selectedOccurrenceItem, setSelectedOccurrenceItem] = useState(null);
  const editability = useAuditEditability(auditNumber);
  const { isReadOnly } = editability;
  const accountData = useAuditAccountData(auditNumber, location.state);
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
    applyTotalDiscount,
    handleItemAction,
    handleItemDiscount: applyItemDiscount,
    handleBulkItemDiscount: applyBulkItemDiscount,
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
    const items = selectedItemsToDiscount;
    if (isReadOnly || items.length === 0) return;
    applyBulkItemDiscount(items, details);
    unselectBulkItems(items);
    await updateChecklistForItems(items, true);
  };
  const handleBulkItemReversal = async () => {
    const items = selectedItemsToRevert;
    if (isReadOnly || items.length === 0) return;
    revertBulkItemDiscount(items);
    unselectBulkItems(items);
    await updateChecklistForItems(items, false);
  };
  const { guideNumber, protocolNumber } = getAccountReferences(
    billingItems,
    accountNumber,
    location.state,
  );
  const handleDiscountItemAction = (item) => {
    setSelectedOccurrenceItem(item);
    handleItemAction(item);
    if (item.revertDiscount) {
      unselectBulkItem(item);
      void itemChecklist.toggleItem(item, false);
    }
  };
  const handleItemDiscount = (details) => {
    const item = selectedDiscountItem;
    applyItemDiscount(details);
    if (item && Number(details.discountedQuantity) > 0) {
      unselectBulkItem(item);
      void itemChecklist.toggleItem(item, true);
    }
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
        onToggleDetails={toggleDetails}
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
        beneficiaryType={audit?.beneficiaryType}
        isRefreshing={isRefreshing}
        onRefresh={refreshAudit}
        editability={editability}
        isTotalDiscounted={isTotalDiscounted}
        totalDiscountDetails={totalDiscountDetails}
        isReadOnly={isReadOnly}
        onApplyTotalDiscount={applyTotalDiscount}
        onRevertTotalDiscount={revertTotalDiscount}
        selectedBulkItemCount={selectedItemsToDiscount.length}
        revertibleBulkItemCount={selectedItemsToRevert.length}
        onApplySelectedItemDiscount={handleBulkItemDiscount}
        onRevertSelectedItemDiscount={handleBulkItemReversal}
        onClearSelectedBulkItems={clearSelectedBulkItems}
        itemChecklist={itemChecklist}
      />

      <AccountTabs activeTab={activeTab} onTabChange={handleTabChange} />

      {loadError && (
        <p className="audit-account-load-error" role="alert">
          {loadError}
        </p>
      )}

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
        isDetailsExpanded={isDetailsExpanded}
        isReadOnly={isReadOnly}
        isTotalDiscounted={isTotalDiscounted}
        itemDiscounts={itemDiscounts}
        selectedBulkItems={selectedBulkItems}
        onToggleBulkItem={handleToggleBulkItem}
        onDiscountItemAction={handleDiscountItemAction}
        onSelectOccurrenceItem={setSelectedOccurrenceItem}
        itemChecklist={itemChecklist}
      />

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
