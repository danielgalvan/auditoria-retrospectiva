// @vitest-environment node
import { describe, expect, it } from "vitest";

import { formatCurrency, hasCurrencyValue, isPositiveCurrency, parseCurrency } from "./currency";

describe("currency", () => {
  it("aceita valores numéricos devolvidos pela API", () => {
    expect(parseCurrency(135)).toBe(135);
    expect(parseCurrency(135.5)).toBe(135.5);
    expect(formatCurrency(135)).toBe("R$ 135,00");
  });

  it("aceita valores já formatados para pt-BR", () => {
    expect(parseCurrency("R$ 2.500.000,00")).toBe(2500000);
    expect(parseCurrency("1.234")).toBe(1234);
    expect(isPositiveCurrency("R$ 0,01")).toBe(true);
  });

  it("trata valores ausentes ou inválidos como zero", () => {
    expect(parseCurrency(null)).toBe(0);
    expect(parseCurrency(undefined)).toBe(0);
    expect(parseCurrency("sem valor")).toBe(0);
    expect(hasCurrencyValue(0)).toBe(true);
    expect(hasCurrencyValue("R$ 0,00")).toBe(true);
    expect(hasCurrencyValue(null)).toBe(false);
    expect(isPositiveCurrency(null)).toBe(false);
  });
});
