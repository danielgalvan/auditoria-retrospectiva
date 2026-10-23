import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountHemotherapy({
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
      title="Procedimentos hemoterápicos da conta"
      details={providerDetails()}
      columns={createItemColumns({ includeExecutionDateTimes: true, onOpenOccurrences })}
      tableClassName="gas-table"
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      onSelectOccurrenceItem={onSelectOccurrenceItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountHemotherapy;
