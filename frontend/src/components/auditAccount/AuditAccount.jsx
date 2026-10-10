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

import "./AuditAccount.css";

function AuditAccount() {
  const navigate = useNavigate();
  const location = useLocation();
  const { auditNumber } = useParams();
  const [activeTab, setActiveTab] = useState("Conta geral");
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
    isTotalDiscounted,
    itemDiscounts,
    revertTotalDiscount,
    selectedDiscountItem,
    setSelectedDiscountItem,
    totalDiscountDetails,
  } = discounts;
  const { guideNumber, protocolNumber } = getAccountReferences(
    billingItems,
    accountNumber,
    location.state,
  );
  const handleDiscountItemAction = (item) => {
    setSelectedOccurrenceItem(item);
    handleItemAction(item);
    if (item.revertDiscount) void itemChecklist.toggleItem(item, false);
  };
  const handleItemDiscount = (details) => {
    const item = selectedDiscountItem;
    applyItemDiscount(details);
    if (item && Number(details.discountedQuantity) > 0) {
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
