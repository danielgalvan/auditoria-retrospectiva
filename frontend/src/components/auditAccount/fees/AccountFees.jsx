import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, simpleDetails } from "../shared/accountGuideConfig";

function AccountFees({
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
      title="Taxas da conta"
      guideLabel="Internação"
      details={simpleDetails("Tipo Faturamento", (_, guide) => guide.items[0]?.billingType)}
      columns={createItemColumns({ includeAlerts: false, includeEndDate: false })}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      onSelectOccurrenceItem={onSelectOccurrenceItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountFees;
