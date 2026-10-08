import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, simpleDetails } from "../shared/accountGuideConfig";

function AccountDailies({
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
      title="Diárias da conta"
      details={simpleDetails("Tipo Internação", (_, guide) => guide.items[0]?.admissionType)}
      columns={createItemColumns({ includeEndDate: false })}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      onSelectOccurrenceItem={onSelectOccurrenceItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountDailies;
