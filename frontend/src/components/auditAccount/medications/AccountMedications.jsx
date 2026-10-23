import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountMedications({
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
      title="Medicamentos da conta"
      details={providerDetails()}
      columns={createItemColumns({
        includeUnit: true,
        includeExecutionDateTimes: true,
        executionStartField: "materialStartDateTime",
        executionEndField: "materialEndDateTime",
        onOpenOccurrences,
      })}
      tableClassName="material-table"
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      onSelectOccurrenceItem={onSelectOccurrenceItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountMedications;
