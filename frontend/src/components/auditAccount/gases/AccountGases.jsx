import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountGases({ audit, items, isTotalDiscounted, onDiscountItem }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Gases da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({})}
      tableClassName="gas-table"
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
    />
  );
}

export default AccountGases;
