import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, simpleDetails } from "../shared/accountGuideConfig";

function AccountFees({ audit, items }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Taxas da conta"
      guideLabel="Internação"
      details={simpleDetails("Tipo Faturamento", (audit) => audit?.category)}
      columns={createItemColumns({ compactQuantities: false })}
    />
  );
}

export default AccountFees;
