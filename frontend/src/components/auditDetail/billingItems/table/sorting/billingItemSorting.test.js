// @vitest-environment node
import { describe, expect, it } from "vitest";

import { sortBillingItems } from "./billingItemSorting";

describe("sortBillingItems", () => {
  it("ordena valores numéricos e mantém valores vazios no fim", () => {
    const items = [{ number: 20 }, { number: 3 }, { number: null }];

    expect(sortBillingItems(items, "number", "asc").map(({ number }) => number)).toEqual([
      3,
      20,
      null,
    ]);
    expect(sortBillingItems(items, "number", "desc").map(({ number }) => number)).toEqual([
      20,
      3,
      null,
    ]);
  });

  it("compara valores monetários no formato brasileiro", () => {
    const items = [{ currentValue: "R$ 20,00" }, { currentValue: "R$ 100,00" }];

    expect(
      sortBillingItems(items, "calculatedValue", "asc").map(({ currentValue }) => currentValue),
    ).toEqual(["R$ 20,00", "R$ 100,00"]);
  });

  it("ordena o valor liberado usando o campo recebido do backend", () => {
    const items = [{ releasedValue: 85 }, { releasedValue: 160 }];

    expect(
      sortBillingItems(items, "releasedValue", "desc").map(({ releasedValue }) => releasedValue),
    ).toEqual([160, 85]);
  });

  it("não altera a lista se a coluna ou a direção não forem válidas", () => {
    const items = [{ number: 2 }, { number: 1 }];

    expect(sortBillingItems(items, "missing", "asc")).toBe(items);
    expect(sortBillingItems(items, "number", "sideways")).toBe(items);
  });
});
