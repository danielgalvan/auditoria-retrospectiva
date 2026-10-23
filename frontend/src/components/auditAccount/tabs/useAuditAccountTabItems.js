import { useMemo } from "react";

import { applyItemDiscounts } from "../../../utils/itemDiscounts";
import { parseCurrency } from "../../../utils/currency";
import {
  attachAccountProviders,
  buildGeneralAccountItems,
  getItemOriginTab,
  selectGeneralItemsByExpenseType,
  sortItemsByBillingAccountOrder,
} from "../checklist/billingItemSelectors";

const expenseTabs = {
  Procedimentos: {
    expenseType: "1",
    requiresProcedureAccount: true,
    procedureType: "P",
    excludeHonoraria: true,
    excludeParticipants: false,
  },
  Pacotes: { expenseType: "4", requiresProcedureAccount: true },
  Diárias: { expenseType: "3" },
  Taxas: { expenseType: "2" },
  Materiais: { expenseType: "3", requiresMaterialAccount: true },
  Medicamentos: { expenseType: "2", requiresMaterialAccount: true },
  OPME: { expenseType: "7", requiresMaterialAccount: true },
  Gases: { expenseType: "1", requiresMaterialAccount: true },
  "Proc. hemoterápicos": { expenseType: "1", requiresProcedureAccount: true, procedureType: "HM" },
};

export function useAuditAccountTabItems(
  activeTab,
  billingItems,
  billingGeneralItems,
  billingHeader,
  itemDiscounts,
) {
  const effectiveItems = useMemo(
    () => applyItemDiscounts(billingGeneralItems, itemDiscounts),
    [billingGeneralItems, itemDiscounts],
  );
  return useMemo(() => {
    if (activeTab === "Conta geral") return buildGeneralAccountItems(billingItems, effectiveItems);
    if (activeTab === "Itens glosados") {
      const discountedItems = attachAccountProviders(
        billingItems,
        effectiveItems
          .filter((item) => parseCurrency(item.auditedValue) > 0)
          .map((item) => ({ ...item, originTab: getItemOriginTab(item) })),
      );
      return sortItemsByBillingAccountOrder(discountedItems, billingItems);
    }
    const options = expenseTabs[activeTab];
    return options
      ? selectGeneralItemsByExpenseType({
          billingItems,
          generalItems: effectiveItems,
          billingHeader,
          ...options,
        })
      : [];
  }, [activeTab, billingItems, effectiveItems, billingHeader]);
}
