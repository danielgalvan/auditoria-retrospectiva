import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountOpme({ audit, items, isTotalDiscounted, onDiscountItem }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="OPME da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({ includeUnit: true })}
      tableClassName="material-table"
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
    />
  );
}

export default AccountOpme;
