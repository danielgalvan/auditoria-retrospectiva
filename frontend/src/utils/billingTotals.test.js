import { describe, expect, it } from "vitest";

import {
  formatOptionalCurrency,
  hasCompleteCurrencyValues,
  sumCurrencyField,
  unavailableCurrencyTotals,
} from "./billingTotals";

describe("billingTotals", () => {
  const items = [
    { currentValue: "R$ 10,50", auditedValue: 1 },
    { currentValue: 2.5, auditedValue: 0 },
  ];

  it("valida e soma campos monetários em formatos distintos", () => {
    expect(hasCompleteCurrencyValues(items, ["currentValue", "auditedValue"])).toBe(true);
    expect(sumCurrencyField(items, "currentValue")).toBe(13);
  });

  it("mantém a indisponibilidade e a formatação padronizadas", () => {
    expect(formatOptionalCurrency(null)).toBe("Informar Valor");
    expect(unavailableCurrencyTotals(["total", "final"])).toEqual({
      total: "Informar Valor",
      final: "Informar Valor",
    });
  });
});
