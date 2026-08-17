import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountGases({ audit, items }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Gases da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({ compactQuantities: true })}
      tableClassName="gas-table"
    />
  );
}

export default AccountGases;
