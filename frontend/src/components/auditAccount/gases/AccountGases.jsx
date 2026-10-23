import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountGases({
  audit,
  auditNumber,
  items,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  onOpenOccurrences,
  isReadOnly,
}) {
  return (
    <AccountGuideItems
      audit={audit}
      auditNumber={auditNumber}
      items={items}
      title="Gases da conta"
      details={providerDetails()}
      columns={createItemColumns({
        includeExecutionDateTimes: true,
        executionStartField: "materialStartDateTime",
        executionEndField: "materialEndDateTime",
        onOpenOccurrences,
      })}
      tableClassName="gas-table"
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      onSelectOccurrenceItem={onSelectOccurrenceItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountGases;
