import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountOpme({ audit, items }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="OPME da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({ includeUnit: true, compactQuantities: true })}
      tableClassName="material-table"
    />
  );
}

export default AccountOpme;
