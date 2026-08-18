import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, simpleDetails } from "../shared/accountGuideConfig";

function AccountDailies({ audit, items, isTotalDiscounted, onDiscountItem }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Diárias da conta"
      guideLabel="Internação"
      details={simpleDetails("Tipo Internação", (audit) => audit?.category)}
      columns={createItemColumns({})}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
    />
  );
}

export default AccountDailies;
