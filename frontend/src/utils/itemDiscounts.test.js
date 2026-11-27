// @vitest-environment node
import { describe, expect, it } from "vitest";

import { applyItemDiscounts } from "./itemDiscounts";

describe("applyItemDiscounts", () => {
  it("atualiza o mesmo item que aparece na aba de origem e em Itens glosados", () => {
    const [item] = applyItemDiscounts(
      [
        {
          id: "43",
          billedQuantity: 2,
          unitValue: 50,
          currentValue: 100,
          auditedValue: 0,
        },
      ],
      {
        43: { discountedQuantity: 1, history: [{ action: "Glosa aplicada" }] },
      },
    );

    expect(item).toMatchObject({
      id: "43",
      discountedItemQuantity: 1,
      auditedValue: 50,
      finalQuantity: 1,
      finalValue: 50,
    });
  });

  it("remove a glosa visual ao receber quantidade zero na reversão", () => {
    const [item] = applyItemDiscounts(
      [{ id: "43", billedQuantity: 1, unitValue: 100, currentValue: 100 }],
      { 43: { discountedQuantity: 0 } },
    );

    expect(item.auditedValue).toBe(0);
    expect(item.finalValue).toBe(100);
  });
});
