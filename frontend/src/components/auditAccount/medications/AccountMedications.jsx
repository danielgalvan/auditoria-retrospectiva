import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountMedications({ audit, items }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Medicamentos da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({ includeUnit: true, compactQuantities: true })}
      tableClassName="material-table"
    />
  );
}

export default AccountMedications;
