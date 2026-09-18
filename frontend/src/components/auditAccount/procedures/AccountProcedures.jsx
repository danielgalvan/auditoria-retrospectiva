import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, procedureDetails } from "../shared/accountGuideConfig";

function AccountProcedures({ audit, items, isTotalDiscounted, onDiscountItem, isReadOnly }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Procedimentos da conta"
      guideLabel="SP/SADT"
      details={procedureDetails()}
      columns={createItemColumns({
        includeAlerts: false,
        includeEndDate: false,
        includePort: true,
      })}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
      isReadOnly={isReadOnly}
    />
  );
}

export default AccountProcedures;
