import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, simpleDetails } from "../shared/accountGuideConfig";

function AccountDailies({
  audit,
  items,
  isTotalDiscounted,
  onDiscountItem,
  onSelectOccurrenceItem,
  isReadOnly,
}) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Diárias da conta"
      guideLabel="Internação"
      details={simpleDetails("Tipo Internação", (_, guide) => guide.items[0]?.admissionType)}
      columns={createItemColumns({ includeAlerts: false, includeEndDate: false })}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      onSelectOccurrenceItem={onSelectOccurrenceItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountDailies;
