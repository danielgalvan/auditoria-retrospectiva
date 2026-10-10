import { useMemo, useState } from "react";

import AccountFooter from "../footer/AccountFooter";
import "../general/AccountGeneral.css";
import "./AccountGuideItems.css";
import { useBillingItemChecklistContext } from "../checklist/useBillingItemChecklistContext";
import AccountGuideCard from "./AccountGuideCard";
import { groupAccountGuideItems } from "./groupAccountGuideItems";
import { useAccountGuideListHeight } from "./useAccountGuideListHeight";
import { useExpandedAccounts } from "./useExpandedAccounts";

function AccountGuideItems({
  audit,
  auditNumber,
  items = [],
  title,
  details,
  columns,
  tableClassName = "",
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  isReadOnly = false,
}) {
  const {
    checkedByKey,
    toggleItem: onToggleItemCheck,
    isLoading: isChecklistLoading,
    error: checklistError,
    isUpdating: isChecklistUpdating,
  } = useBillingItemChecklistContext();
  const [selectedItem, setSelectedItem] = useState(null);
  const containerRef = useAccountGuideListHeight();
  const accounts = useMemo(() => groupAccountGuideItems(items), [items]);
  const [expandedAccounts, toggleExpandedAccount] = useExpandedAccounts(accounts, auditNumber);

  function toggleAccount(number) {
    setSelectedItem(null);
    toggleExpandedAccount(number);
  }

  function selectItem(itemId, item) {
    setSelectedItem(itemId);
    onSelectOccurrenceItem?.(item);
  }

  return (
    <section
      ref={containerRef}
      className="account-general account-item-list"
      aria-label={title}
      onClick={() => setSelectedItem(null)}
    >
      <div className={`account-guides-list${expandedAccounts.length ? " has-expanded-guide" : ""}`}>
        {accounts.map((account) => (
          <AccountGuideCard
            key={account.number}
            account={account}
            audit={audit}
            details={details}
            columns={columns}
            tableClassName={tableClassName}
            isExpanded={expandedAccounts.includes(account.number)}
            onToggle={() => toggleAccount(account.number)}
            selectedItem={selectedItem}
            onSelectItem={selectItem}
            isTotalDiscounted={isTotalDiscounted}
            onDiscountItem={onDiscountItem}
            isReadOnly={isReadOnly}
            checkedByKey={checkedByKey}
            onToggleItemCheck={onToggleItemCheck}
            isChecklistLoading={isChecklistLoading}
            checklistError={checklistError}
            isChecklistUpdating={isChecklistUpdating}
          />
        ))}
      </div>
      <AccountFooter
        items={accounts.flatMap((account) => account.items)}
        showValues={false}
        showQuantities
      />
    </section>
  );
}

export default AccountGuideItems;
