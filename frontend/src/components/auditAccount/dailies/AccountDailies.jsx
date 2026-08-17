import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, simpleDetails } from "../shared/accountGuideConfig";

function AccountDailies({ audit, items }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Diárias da conta"
      guideLabel="Internação"
      details={simpleDetails("Tipo Internação", (audit) => audit?.category)}
      columns={createItemColumns({ compactQuantities: false })}
    />
  );
}

export default AccountDailies;
