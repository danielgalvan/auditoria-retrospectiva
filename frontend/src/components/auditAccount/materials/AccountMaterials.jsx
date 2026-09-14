import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountMaterials({ audit, items, isTotalDiscounted, onDiscountItem, isReadOnly }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Materiais da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({ includeUnit: true })}
      tableClassName="material-table"
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountMaterials;
