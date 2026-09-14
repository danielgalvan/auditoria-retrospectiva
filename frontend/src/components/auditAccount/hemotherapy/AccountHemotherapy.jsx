import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountHemotherapy({ audit, items, isTotalDiscounted, onDiscountItem, isReadOnly }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Procedimentos hemoterápicos da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({})}
      tableClassName="gas-table"
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountHemotherapy;
