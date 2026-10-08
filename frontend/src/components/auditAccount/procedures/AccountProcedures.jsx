import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, procedureDetails } from "../shared/accountGuideConfig";

function AccountProcedures({
  audit,
  auditNumber,
  items,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  isReadOnly,
}) {
  return (
    <AccountGuideItems
      audit={audit}
      auditNumber={auditNumber}
      items={items}
      title="Procedimentos da conta"
      details={procedureDetails()}
      columns={createItemColumns({ includeEndDate: false })}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      onSelectOccurrenceItem={onSelectOccurrenceItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountProcedures;
