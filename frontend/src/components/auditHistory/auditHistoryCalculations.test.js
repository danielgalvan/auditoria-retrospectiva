// @vitest-environment node
import { describe, expect, it } from "vitest";

import { currency, groupGuidesByProvider, sumGuides } from "./auditHistoryCalculations";

describe("cálculos do histórico da auditoria", () => {
  it("soma valores e itens convertendo números recebidos como texto", () => {
    expect(
      sumGuides([
        { originalValue: "100.50", currentValue: "80.50", discountValue: "20", itemQuantity: "3" },
        { originalValue: 25, currentValue: 10, discountValue: 15, itemQuantity: 2 },
        {
          originalValue: null,
          currentValue: "inválido",
          discountValue: undefined,
          itemQuantity: null,
        },
      ]),
    ).toEqual({ original: 125.5, current: 90.5, discount: 35, items: 5 });
  });

  it("agrupa guias por prestador e calcula os subtotais de cada grupo", () => {
    const groups = groupGuidesByProvider([
      {
        provider: "Hospital Alfa",
        originalValue: 100,
        currentValue: 80,
        discountValue: 20,
        itemQuantity: 3,
      },
      {
        provider: "Clínica Beta",
        originalValue: 50,
        currentValue: 50,
        discountValue: 0,
        itemQuantity: 1,
      },
      {
        provider: "Hospital Alfa",
        originalValue: 25,
        currentValue: 20,
        discountValue: 5,
        itemQuantity: 2,
      },
    ]);

    expect(groups).toEqual([
      {
        name: "Hospital Alfa",
        guides: [
          expect.objectContaining({ originalValue: 100 }),
          expect.objectContaining({ originalValue: 25 }),
        ],
        totals: { original: 125, current: 100, discount: 25, items: 5 },
      },
      {
        name: "Clínica Beta",
        guides: [expect.objectContaining({ originalValue: 50 })],
        totals: { original: 50, current: 50, discount: 0, items: 1 },
      },
    ]);
  });

  it("formata moeda brasileira e representa valores ausentes", () => {
    expect(currency(1234.5)).toContain("1.234,50");
    expect(currency(0)).toContain("0,00");
    expect(currency(null)).toBe("—");
    expect(currency(undefined)).toBe("—");
  });
});
