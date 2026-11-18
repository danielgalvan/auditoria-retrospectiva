// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  buildGeneralAccountItems,
  getItemOriginTab,
  selectGeneralItemsByExpenseType,
} from "./billingItemSelectors";

const billingItems = [
  {
    number: "12506",
    guideNumber: 100,
    type: "Guia de resumo de internação",
    status: "V",
  },
];

describe("billingItemSelectors", () => {
  it("mantém a classificação de procedimentos e hemoterápicos por aba", () => {
    const generalItems = [
      {
        id: "procedure",
        expenseType: "1",
        procedureAccountId: 1,
        procedureType: "P",
        accountNumber: "12506",
        guideNumber: 100,
      },
      {
        id: "hemo",
        expenseType: "1",
        procedureAccountId: 2,
        procedureType: "HM",
        accountNumber: "12506",
        guideNumber: 100,
      },
    ];

    expect(
      selectGeneralItemsByExpenseType({
        billingItems,
        generalItems,
        billingHeader: {},
        expenseType: "1",
        requiresProcedureAccount: true,
        procedureType: "P",
      }),
    ).toHaveLength(1);
    expect(
      selectGeneralItemsByExpenseType({
        billingItems,
        generalItems,
        billingHeader: {},
        expenseType: "1",
        requiresProcedureAccount: true,
        procedureType: "HM",
      })[0].id,
    ).toBe("hemo");
  });

  it("agrupa itens por conta e identifica a origem de glosa", () => {
    const items = buildGeneralAccountItems(billingItems, [
      { id: "item", accountNumber: "12506", guideNumber: 100 },
    ]);

    expect(items).toHaveLength(1);
    expect(items[0].accountNumber).toBe("12506");
    expect(items[0].guideItems).toEqual([{ id: "item", accountNumber: "12506", guideNumber: 100 }]);
    expect(getItemOriginTab({ expenseType: "1", materialAccountId: 10 })).toBe("Gases");
    expect(getItemOriginTab({ expenseType: "1", procedureType: "HM" })).toBe("Proc. hemoterápicos");
  });
});
