import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, providerDetails } from "../shared/accountGuideConfig";

function AccountHemotherapy({ audit, items }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Procedimentos hemoterápicos da conta"
      guideLabel="Internação"
      details={providerDetails()}
      columns={createItemColumns({})}
      tableClassName="gas-table"
    />
  );
}

export default AccountHemotherapy;
