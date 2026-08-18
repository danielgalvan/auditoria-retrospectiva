import AccountGuideItems from "../shared/AccountGuideItems";
import { createItemColumns, simpleDetails } from "../shared/accountGuideConfig";

function AccountPackages({ audit, items, isTotalDiscounted, onDiscountItem }) {
  return (
    <AccountGuideItems
      audit={audit}
      items={items}
      title="Pacotes da conta"
      guideLabel="Pacote"
      details={simpleDetails("Tipo Faturamento", () => "Pacote fechado")}
      columns={createItemColumns({})}
      isTotalDiscounted={isTotalDiscounted}
      onDiscountItem={onDiscountItem}
    />
  );
}

export default AccountPackages;
