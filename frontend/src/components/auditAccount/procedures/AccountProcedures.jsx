import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, procedureDetails } from "../shared/accountGuideConfig";

function AccountProcedures({ audit, items, isTotalDiscounted, onDiscountItem }) {
  return <AccountGuideItems
    audit={audit}
    items={items}
    title="Procedimentos da conta"
    guideLabel="SP/SADT"
    details={procedureDetails()}
    columns={createItemColumns({})}
    isTotalDiscounted={isTotalDiscounted}
    onDiscountItem={onDiscountItem}
  />;
}

export default AccountProcedures;
