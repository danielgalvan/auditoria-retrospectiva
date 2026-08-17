import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountMaterials({ audit, items }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Materiais da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({ includeUnit: true, compactQuantities: true })}
      tableClassName="material-table"
    />
  );
}

export default AccountMaterials;
